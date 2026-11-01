"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  AUTH_EVENTS,
  AUTH_STORAGE_KEYS,
  clearAuthStorage,
  isApiError,
  logoutRequest,
  setAuthNavigationHandler,
  storeAuthTokens,
} from "@/lib/api-client";
import { useCapacitorInit } from "@/hooks/use-capacitor-init";
import {
  getMe,
  login as loginRequest,
} from "@/app/modules/auth/server/api/auth.api";
import type {
  MeResponse,
  OnboardingStatus,
} from "@/app/modules/auth/server/types/auth.types";

export type AuthUser = {
  id: string;
  email: string;
  role: string;
  name?: string;
  organizationId?: number | null;
  /** Status of a self-registered organization; "approved" for CS-created ones. */
  onboardingStatus?: OnboardingStatus;
  /** false until CS approves the organization: business endpoints answer 403. */
  organizationApproved?: boolean;
};

type User = AuthUser | null;

export interface LoginResult {
  organizationApproved: boolean;
  onboardingStatus: OnboardingStatus;
}

interface AuthContextType {
  user: User;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Throws ApiError (status / code / retryAfter) on failure. */
  login: (
    email: string,
    password: string,
    captchaId?: string,
    captchaSolution?: string,
  ) => Promise<LoginResult>;
  /** `all` revokes every session of the user (sign out everywhere). */
  logout: (all?: boolean) => Promise<void>;
  /** Update the cached onboarding state (e.g. after GET /onboarding/me). */
  setOnboardingState: (status: OnboardingStatus, approved: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readSavedUser(): User {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.user);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function saveUser(user: User): void {
  if (typeof window === "undefined") return;
  try {
    if (user) localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(user));
    else localStorage.removeItem(AUTH_STORAGE_KEYS.user);
  } catch {
    // storage unavailable
  }
}

function displayName(me: MeResponse, fallback?: string): string | undefined {
  return (
    me.full_name ||
    [me.first_name, me.last_name].filter(Boolean).join(" ") ||
    fallback ||
    me.email.split("@")[0]
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  useCapacitorInit();

  const [user, setUserState] = useState<User>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();

  const setUser = useCallback((next: User | ((prev: User) => User)) => {
    setUserState((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      saveUser(value);
      return value;
    });
  }, []);

  // Let api-client redirect with the client router (no full reload)
  useEffect(() => {
    setAuthNavigationHandler((path) => router.replace(path));
    return () => setAuthNavigationHandler(null);
  }, [router]);

  // Session ended by api-client (refresh failed) / organization gate hit
  useEffect(() => {
    const onExpired = () => {
      setUserState(null);
      queryClient.clear();
    };
    const onPending = () => {
      setUser((prev) =>
        prev && prev.organizationApproved !== false
          ? {
              ...prev,
              organizationApproved: false,
              onboardingStatus:
                prev.onboardingStatus && prev.onboardingStatus !== "approved"
                  ? prev.onboardingStatus
                  : "submitted",
            }
          : prev,
      );
    };
    // Another tab signed in / out
    const onStorage = (e: StorageEvent) => {
      if (e.key === AUTH_STORAGE_KEYS.user) setUserState(readSavedUser());
    };
    window.addEventListener(AUTH_EVENTS.sessionExpired, onExpired);
    window.addEventListener(AUTH_EVENTS.organizationPending, onPending);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_EVENTS.sessionExpired, onExpired);
      window.removeEventListener(AUTH_EVENTS.organizationPending, onPending);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient, setUser]);

  useEffect(() => {
    let cancelled = false;
    const initAuth = async () => {
      const savedUser = readSavedUser();
      if (savedUser) {
        // Show the saved user right away; /auth/me (with refresh on 401) confirms it.
        setUserState(savedUser);
        try {
          const me = await getMe();
          if (!cancelled && me) {
            setUser((prev) =>
              prev
                ? {
                    ...prev,
                    id: String(me.id),
                    email: me.email,
                    role: me.user_type || prev.role,
                    name: displayName(me, prev.name),
                    organizationId: me.organization_id ?? prev.organizationId,
                  }
                : prev,
            );
          }
        } catch (err) {
          // 401 after a failed refresh: api-client already cleared the session.
          // Network errors keep the saved user (offline mobile use).
          if (!cancelled && isApiError(err) && err.status === 401) {
            clearAuthStorage();
            setUserState(null);
          }
        }
      }
      if (!cancelled) setIsLoading(false);
    };
    initAuth();
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      captchaId?: string,
      captchaSolution?: string,
    ): Promise<LoginResult> => {
      const cleanEmail = email.trim();
      const data = await loginRequest({
        email: cleanEmail,
        password,
        role: "transporter",
        captcha_id: captchaId ?? "",
        captcha_solution: (captchaSolution ?? "").trim(),
      });

      // Drop leftovers of a previous session before storing the new tokens
      clearAuthStorage();
      queryClient.clear();
      storeAuthTokens(data);

      const onboardingStatus: OnboardingStatus =
        data.onboarding_status ?? "approved";
      const organizationApproved =
        data.organization_approved ?? onboardingStatus === "approved";

      setUser({
        id: "",
        email: cleanEmail,
        role: data.role,
        name: cleanEmail.split("@")[0],
        organizationId: data.organization_id ?? null,
        onboardingStatus,
        organizationApproved,
      });

      // Fill in id / name in the background
      getMe()
        .then((me) => {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  id: String(me.id),
                  email: me.email,
                  name: displayName(me, prev.name),
                  organizationId: me.organization_id ?? prev.organizationId,
                }
              : prev,
          );
        })
        .catch(() => undefined);

      return { organizationApproved, onboardingStatus };
    },
    [queryClient, setUser],
  );

  const logout = useCallback(
    async (all = false) => {
      // Sends the refresh token so the backend revokes this session (or all of them)
      await logoutRequest(all);
      setUserState(null);
      clearAuthStorage();
      queryClient.clear();
    },
    [queryClient],
  );

  const setOnboardingState = useCallback(
    (status: OnboardingStatus, approved: boolean) => {
      setUser((prev) =>
        prev &&
        (prev.onboardingStatus !== status ||
          prev.organizationApproved !== approved)
          ? { ...prev, onboardingStatus: status, organizationApproved: approved }
          : prev,
      );
    },
    [setUser],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      setOnboardingState,
    }),
    [user, isLoading, login, logout, setOnboardingState],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
