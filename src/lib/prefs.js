/** Landing preferences stored before the budget state exists. */

/** @returns {Storage|null} */
function defaultStorage() {
  try {
    return globalThis.localStorage || null
  } catch {
    return null
  }
}

export const PREFS_KEY = "budget-prefs"

/**
 * Auto-detect locale from navigator.language (fr* → French, else English).
 * @returns {"fr"|"en"}
 */
export function detectLocale() {
  const language = String(globalThis.navigator?.language || "en").toLowerCase()
  return language.startsWith("fr") ? "fr" : "en"
}

/**
 * Read landing preferences (locale/theme picked before the workspace exists).
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 * @returns {{locale?: "fr"|"en", theme?: "light"|"dark"|"system"}|null}
 */
export function readLandingPrefs(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(PREFS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const prefs = {
      ...(parsed.locale === "fr" || parsed.locale === "en" ? { locale: parsed.locale } : {}),
      ...(["light", "dark", "system"].includes(parsed.theme) ? { theme: parsed.theme } : {}),
    }
    return Object.keys(prefs).length ? prefs : null
  } catch {
    return null
  }
}

/**
 * Persist landing preferences through an injected storage (used in tests).
 * @param {{locale?: string, theme?: string}} patch
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 */
export function writeLandingPrefsTo(patch, storage) {
  try {
    const current = readLandingPrefs(storage) || {}
    const next = {
      ...current,
      ...(patch?.locale === "fr" || patch?.locale === "en" ? { locale: patch.locale } : {}),
      ...(["light", "dark", "system"].includes(patch?.theme) ? { theme: patch.theme } : {}),
    }
    if (Object.keys(next).length) storage?.setItem(PREFS_KEY, JSON.stringify(next))
  } catch {
    /* prefs are best-effort */
  }
}

/**
 * Persist landing preferences.
 * @param {{locale?: string, theme?: string}} patch
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 */
export function writeLandingPrefs(patch, storage) {
  writeLandingPrefsTo(patch, storage === undefined ? defaultStorage() : storage)
}

/**
 * Clear landing preferences once the app has absorbed them.
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 */
export function clearLandingPrefs(storage) {
  const active = storage === undefined ? defaultStorage() : storage
  try {
    active?.removeItem(PREFS_KEY)
  } catch {
    /* ignore */
  }
}
