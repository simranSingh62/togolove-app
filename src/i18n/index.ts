import * as SecureStore from "expo-secure-store";
import { useCallback, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { en } from "./en";
import type { TranslationKey } from "./fr";
import { fr } from "./fr";

export type Locale = "fr" | "en";
export type { TranslationKey };

const dictionaries: Record<Locale, Record<TranslationKey, string>> = { fr, en };
const STORAGE_KEY = "togolove_locale";

let current: Locale = "fr"; // contract: French is the default
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function getLocale(): Locale {
  return current;
}

async function persist(locale: Locale) {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, locale);
      }
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, locale);
    }
  } catch {
    // the language still works for this session
  }
}

// Change the language now and remember it for the next launch.
export function setLocale(locale: Locale) {
  current = locale;
  notify();
  persist(locale);
}

// Call once when the app starts: restores the saved language.
export async function loadLocale() {
  try {
    const saved =
      Platform.OS === "web"
        ? typeof localStorage !== "undefined"
          ? localStorage.getItem(STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(STORAGE_KEY);
    if (saved === "fr" || saved === "en") {
      current = saved;
      notify();
    }
  } catch {
    // keep French
  }
}

export function t(key: TranslationKey): string {
  return dictionaries[current][key] ?? fr[key] ?? key;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// In a screen: const t = useT();  then  t("settings.title")
// The screen redraws by itself when the language changes.
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale, getLocale);
}

export function useT() {
  const locale = useLocale();
  return useCallback(
    (key: TranslationKey): string => dictionaries[locale][key] ?? fr[key] ?? key,
    [locale],
  );
}
