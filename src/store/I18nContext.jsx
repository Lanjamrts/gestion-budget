/** Locale subscription and translation hook built on i18n.js. */
import { useCallback, useSyncExternalStore } from "react"
import { getLocaleSnapshot, subscribeLocale, t as translate } from "../lib/i18n.js"

/**
 * Current locale, reactive to setLocale().
 * @returns {"fr"|"en"}
 */
export function useLocale() {
  return useSyncExternalStore(subscribeLocale, getLocaleSnapshot, getLocaleSnapshot)
}

/**
 * Translation function bound to the current locale.
 * @returns {(key: string, params?: Record<string, string|number>) => string}
 */
export function useT() {
  const locale = useLocale()
  return useCallback((key, params = {}) => translate(key, params, locale), [locale])
}
