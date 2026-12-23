/** Applies the active theme and follows the OS preference live in system mode. */
import { useEffect } from "react"
import { applyThemeToDocument, resolveTheme } from "../lib/theme.js"

/**
 * @param {"light"|"dark"|"system"} preference
 */
export function useAppliedTheme(preference) {
  useEffect(() => {
    const media = globalThis.matchMedia?.("(prefers-color-scheme: dark)")
    const apply = () => {
      applyThemeToDocument(preference, { systemDark: Boolean(media?.matches) })
    }
    apply()
    if (preference === "system" && media?.addEventListener) {
      media.addEventListener("change", apply)
      return () => media.removeEventListener("change", apply)
    }
    return undefined
  }, [preference])
}

export { resolveTheme }
