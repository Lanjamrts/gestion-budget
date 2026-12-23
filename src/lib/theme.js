/**
 * Theme preference model: light, dark or system. Resolves the active theme,
 * keeps `data-theme`, `color-scheme` and the browser theme-color meta in sync.
 */
export const THEME_OPTIONS = [
  { value: "light", icon: "sun", labelKey: "settings.light" },
  { value: "dark", icon: "moon", labelKey: "settings.dark" },
  { value: "system", icon: "monitor", labelKey: "settings.system" },
]

export const DEFAULT_THEME = "light"

export const THEME_COLORS = {
  light: "#F3F5F2",
  dark: "#090C0A",
}

/**
 * @param {string} preference
 * @returns {boolean}
 */
export function isThemePreference(preference) {
  return preference === "light" || preference === "dark" || preference === "system"
}

/**
 * Resolve a preference to the concrete light/dark theme.
 * @param {string} preference
 * @param {boolean} [systemDark=false]
 * @returns {"light"|"dark"}
 */
export function resolveTheme(preference, systemDark = false) {
  if (preference === "dark") return "dark"
  if (preference === "light") return "light"
  if (preference === "system") return systemDark ? "dark" : "light"
  return DEFAULT_THEME
}

/**
 * Apply the active theme to the document root and the theme-color meta tag.
 * @param {"light"|"dark"|"system"} preference
 * @param {{document?: Document, systemDark?: boolean}} [options]
 * @returns {"light"|"dark"} the resolved theme.
 */
export function applyThemeToDocument(preference, { document: doc = globalThis.document, systemDark } = {}) {
  if (!doc) return resolveTheme(preference, Boolean(systemDark))
  const prefersDark = systemDark === undefined
    ? Boolean(globalThis.matchMedia?.("(prefers-color-scheme: dark)")?.matches)
    : systemDark
  const resolved = resolveTheme(preference, prefersDark)
  const root = doc.documentElement
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
  let meta = doc.querySelector('meta[name="theme-color"]')
  if (!meta) {
    meta = doc.createElement("meta")
    meta.setAttribute("name", "theme-color")
    doc.head?.appendChild(meta)
  }
  meta.setAttribute("content", THEME_COLORS[resolved])
  return resolved
}
