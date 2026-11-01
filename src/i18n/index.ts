import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { resources } from "./locales";
import { setupZodI18n } from "@/lib/zod-i18n";
import {
  FALLBACK_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  DEFAULT_NAMESPACES,
} from "./constants";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: FALLBACK_LANGUAGE,
    defaultNS: DEFAULT_NAMESPACES[0],
    ns: ["common", "auth", "validation", "dashboard", "shipments", "fleet", "drivers", "organization", "profile", "gps", "price_quotes", "pod", "onboarding", "finance", "trips", "compliance", "claims", "settings"],

    interpolation: {
      escapeValue: false, // React already escapes
    },

    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"],
    },

    react: {
      useSuspense: false, // Required for static export / Capacitor
    },
  });

setupZodI18n();

export default i18n;
