import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { applyThemeToDocument, resolveTheme, THEME_COLORS } from "../lib/theme.js"

const tokensPath = resolve(process.cwd(), "src/styles/tokens.css")
const css = readFileSync(tokensPath, "utf8")

function declarations(block) {
  const map = {}
  for (const match of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    map[match[1]] = match[2].trim()
  }
  return map
}

function parseThemes() {
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] || ""
  const darkBlock = css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\}/)?.[1] || ""
  const root = declarations(rootBlock)
  const dark = { ...root, ...declarations(darkBlock) }
  return { light: root, dark }
}

function resolveToken(map, name, depth = 0) {
  const raw = map[name]
  if (!raw || depth > 5) throw new Error(`Missing token --${name}`)
  const ref = raw.match(/^var\(--([\w-]+)\)$/)
  if (ref) return resolveToken(map, ref[1], depth + 1)
  return raw
}

function rgb(hex) {
  const value = hex.replace("#", "")
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  )
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(foreground, background) {
  const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (high + 0.05) / (low + 0.05)
}

const themes = parseThemes()

const TEXT_PAIRS = [
  ["ink", "bg"], ["ink", "surface"], ["ink", "surface-2"], ["ink", "surface-3"],
  ["ink-2", "bg"], ["ink-2", "surface"], ["ink-2", "surface-2"], ["ink-2", "surface-3"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"], ["muted", "surface-3"],
  ["accent", "bg"], ["accent", "surface"], ["accent", "surface-2"], ["accent", "surface-3"],
  ["income", "bg"], ["income", "surface"], ["income", "surface-2"], ["income", "surface-3"],
  ["expense", "bg"], ["expense", "surface"], ["expense", "surface-2"], ["expense", "surface-3"],
  ["warning", "bg"], ["warning", "surface"], ["warning", "surface-2"], ["warning", "surface-3"],
  ["reached", "bg"], ["reached", "surface"], ["reached", "surface-2"], ["reached", "surface-3"],
  ["income", "income-soft"], ["expense", "expense-soft"], ["warning", "warning-soft"], ["reached", "reached-soft"],
  ["accent", "accent-soft"], ["accent-contrast", "accent"],
  ["toast-text", "toast-bg"], ["toast-action", "toast-bg"],
]

const UI_PAIRS = [
  ["accent", "bg"], ["accent", "surface"],
  ["border-strong", "bg"], ["border-strong", "surface"], ["border-strong", "surface-2"],
  ["accent", "surface-3"],
]

describe("theme tokens contrast (WCAG 2.2 AA)", () => {
  for (const themeName of ["light", "dark"]) {
    it(`${themeName}: text pairs meet 4.5:1`, () => {
      const map = themes[themeName]
      const failures = []
      for (const [foreground, background] of TEXT_PAIRS) {
        const ratio = contrast(resolveToken(map, foreground), resolveToken(map, background))
        if (ratio < 4.5) failures.push(`--${foreground} on --${background}: ${ratio.toFixed(2)}`)
      }
      expect(failures).toEqual([])
    })

    it(`${themeName}: UI component and focus pairs meet 3:1`, () => {
      const map = themes[themeName]
      const failures = []
      for (const [foreground, background] of UI_PAIRS) {
        const ratio = contrast(resolveToken(map, foreground), resolveToken(map, background))
        if (ratio < 3) failures.push(`--${foreground} on --${background}: ${ratio.toFixed(2)}`)
      }
      expect(failures).toEqual([])
    })

    it(`${themeName}: decorative hairline borders are visible against the page`, () => {
      const map = themes[themeName]
      expect(contrast(resolveToken(map, "border"), resolveToken(map, "bg"))).toBeGreaterThan(1.15)
    })
  }
})

describe("theme resolution and document application", () => {
  it("resolves light, dark and system preferences", () => {
    expect(resolveTheme("light", true)).toBe("light")
    expect(resolveTheme("dark", false)).toBe("dark")
    expect(resolveTheme("system", false)).toBe("light")
    expect(resolveTheme("system", true)).toBe("dark")
  })

  it("sets data-theme, color-scheme and theme-color meta", () => {
    applyThemeToDocument("dark", { systemDark: false })
    expect(document.documentElement.dataset.theme).toBe("dark")
    expect(document.documentElement.style.colorScheme).toBe("dark")
    expect(document.querySelector('meta[name="theme-color"]').getAttribute("content")).toBe(THEME_COLORS.dark)
    applyThemeToDocument("system", { systemDark: false })
    expect(document.documentElement.dataset.theme).toBe("light")
    expect(document.querySelector('meta[name="theme-color"]').getAttribute("content")).toBe(THEME_COLORS.light)
  })
})
