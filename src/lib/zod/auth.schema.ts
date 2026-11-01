import { z } from "zod";
import type { TFunction } from "i18next";

/* ------------------------------------------------------------------ rules */

/** Backend password policy (src/api/schemas/user.py validate_password_strength). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_SPECIAL_CHARS = "@$!%*?&#";
const PASSWORD_ALLOWED = /^[A-Za-z\d@$!%*?&#]+$/;

export const TIN_REGEX = /^\d{10}$/;
export const TRADE_LICENCE_REGEX = /^[A-Za-z0-9][A-Za-z0-9/\-. ]{2,63}$/;
export const RESET_CODE_REGEX = /^\d{6}$/;
const E164_REGEX = /^\+[1-9]\d{7,14}$/;

/**
 * Normalize Ethiopian phone formats to E.164:
 *   +2519XXXXXXXX / 2519XXXXXXXX / 09XXXXXXXX / 9XXXXXXXX (and 7… for Safaricom).
 * Other E.164 numbers are kept. Returns null when the number is not valid.
 */
export function normalizeEthiopianPhone(value: string): string | null {
  const v = (value || "").replace(/[\s\-()]/g, "");
  if (/^0[79]\d{8}$/.test(v)) return `+251${v.slice(1)}`;
  if (/^[79]\d{8}$/.test(v)) return `+251${v}`;
  if (/^251[79]\d{8}$/.test(v)) return `+${v}`;
  if (/^\+251/.test(v)) return /^\+251[79]\d{8}$/.test(v) ? v : null;
  return E164_REGEX.test(v) ? v : null;
}

/** Remove spaces / dashes from a TIN. */
export function cleanTin(value: string): string {
  return (value || "").replace(/[\s-]/g, "");
}

/** Trade licence number as the backend stores it (single spaces, upper case). */
export function cleanTradeLicence(value: string): string {
  return (value || "").trim().replace(/\s+/g, " ").toUpperCase();
}

/* ---------------------------------------------------------------- schemas */

export function createPasswordSchema(t: TFunction) {
  return z
    .string()
    .min(PASSWORD_MIN_LENGTH, t("auth:validation.password_min", { count: PASSWORD_MIN_LENGTH }))
    .max(PASSWORD_MAX_LENGTH, t("auth:validation.password_max", { count: PASSWORD_MAX_LENGTH }))
    .refine((v) => !/\s/.test(v), t("auth:validation.password_no_spaces"))
    .refine((v) => /[A-Z]/.test(v), t("auth:validation.password_upper"))
    .refine((v) => /[a-z]/.test(v), t("auth:validation.password_lower"))
    .refine((v) => /\d/.test(v), t("auth:validation.password_digit"))
    .refine(
      (v) => /[@$!%*?&#]/.test(v),
      t("auth:validation.password_special", { chars: PASSWORD_SPECIAL_CHARS }),
    )
    .refine(
      (v) => /\s/.test(v) || PASSWORD_ALLOWED.test(v),
      t("auth:validation.password_allowed_chars", { chars: PASSWORD_SPECIAL_CHARS }),
    );
}

export function createEmailSchema(t: TFunction) {
  return z
    .string()
    .trim()
    .min(1, t("auth:validation.email_required"))
    .email(t("auth:validation.email_invalid"));
}

export function createPhoneSchema(t: TFunction) {
  return z
    .string()
    .trim()
    .min(1, t("auth:validation.phone_required"))
    .refine((v) => normalizeEthiopianPhone(v) !== null, t("auth:validation.phone_invalid"));
}

export function createOptionalPhoneSchema(t: TFunction) {
  return z
    .string()
    .trim()
    .refine(
      (v) => v === "" || normalizeEthiopianPhone(v) !== null,
      t("auth:validation.phone_invalid"),
    );
}

function nameSchema(t: TFunction, max = 100) {
  return z
    .string()
    .trim()
    .min(1, t("auth:validation.required"))
    .max(max, t("auth:validation.too_long", { count: max }));
}

export function createSignInSchema(t: TFunction) {
  return z.object({
    email: createEmailSchema(t),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, t("auth:validation.password_min", { count: PASSWORD_MIN_LENGTH }))
      .max(PASSWORD_MAX_LENGTH, t("auth:validation.password_max", { count: PASSWORD_MAX_LENGTH })),
  });
}

export function createForgotPasswordSchema(t: TFunction) {
  return z.object({ email: createEmailSchema(t) });
}

export function createResetPasswordSchema(t: TFunction) {
  return z
    .object({
      email: createEmailSchema(t),
      code: z
        .string()
        .trim()
        .regex(RESET_CODE_REGEX, t("auth:validation.reset_code_invalid")),
      new_password: createPasswordSchema(t),
      confirm_password: z.string().min(1, t("auth:validation.required")),
    })
    .refine((d) => d.new_password === d.confirm_password, {
      message: t("auth:validation.passwords_mismatch"),
      path: ["confirm_password"],
    });
}

export function createChangePasswordSchema(t: TFunction) {
  return z
    .object({
      current_password: z.string().min(1, t("auth:validation.required")),
      new_password: createPasswordSchema(t),
      confirm_password: z.string().min(1, t("auth:validation.required")),
    })
    .refine((d) => d.new_password === d.confirm_password, {
      message: t("auth:validation.passwords_mismatch"),
      path: ["confirm_password"],
    })
    .refine((d) => d.new_password !== d.current_password, {
      message: t("auth:validation.password_same_as_current"),
      path: ["new_password"],
    });
}

export function createSignUpSchema(t: TFunction) {
  return z
    .object({
      company_name: z
        .string()
        .trim()
        .min(2, t("auth:validation.too_short", { count: 2 }))
        .max(255, t("auth:validation.too_long", { count: 255 })),
      company_email: createEmailSchema(t),
      company_phone: createPhoneSchema(t),
      tin: z
        .string()
        .refine((v) => TIN_REGEX.test(cleanTin(v)), t("auth:validation.tin_invalid")),
      trade_licence_number: z
        .string()
        .trim()
        .refine(
          (v) => TRADE_LICENCE_REGEX.test(v.replace(/\s+/g, " ")),
          t("auth:validation.trade_licence_invalid"),
        ),
      contact_first_name: nameSchema(t),
      contact_last_name: nameSchema(t),
      contact_email: createEmailSchema(t),
      contact_phone: createPhoneSchema(t),
      password: createPasswordSchema(t),
      confirm_password: z.string().min(1, t("auth:validation.required")),
    })
    .refine((d) => d.password === d.confirm_password, {
      message: t("auth:validation.passwords_mismatch"),
      path: ["confirm_password"],
    });
}

export function createResendVerificationSchema(t: TFunction) {
  return z.object({ email: createEmailSchema(t) });
}

export function createAcceptInviteSchema(t: TFunction) {
  return z
    .object({
      first_name: nameSchema(t),
      last_name: nameSchema(t),
      phone: createOptionalPhoneSchema(t),
      password: createPasswordSchema(t),
      confirm_password: z.string().min(1, t("auth:validation.required")),
    })
    .refine((d) => d.password === d.confirm_password, {
      message: t("auth:validation.passwords_mismatch"),
      path: ["confirm_password"],
    });
}

export function createTeamInviteSchema(t: TFunction) {
  return z.object({
    email: createEmailSchema(t),
    first_name: z.string().trim().max(100, t("auth:validation.too_long", { count: 100 })),
    last_name: z.string().trim().max(100, t("auth:validation.too_long", { count: 100 })),
  });
}

/* ------------------------------------------------ backwards-compatible */

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

/** @deprecated use createResetPasswordSchema(t) (the backend also needs the email). */
export const resetPasswordSchema = z
  .object({
    email: z.string().email("Please enter a valid email address"),
    code: z.string().regex(RESET_CODE_REGEX, "Enter the 6-digit code from the email"),
    new_password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, "Password must be at least 8 characters")
      .max(PASSWORD_MAX_LENGTH, "Password must be at most 128 characters"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });
