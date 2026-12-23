import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { CATEGORY_PALETTE, CATEGORY_PALETTE_DARK, resolveCategoryColor } from "../lib/schema.js"

const css = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8")

function tokenMap() {
  const read = (block) => Object.fromEntries(
    [...block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()])
  )
  const root = read(css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] || "")
  const dark = { ...root, ...read(css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\}/)?.[1] || "") }
  return { light: root, dark }
}

function rgb(hex) {
  return [0, 2, 4].map((index) => parseInt(hex.slice(index + 1, index + 3), 16) / 255)
}

function linear(channel) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

function oklch(hex) {
  const [r, g, b] = rgb(hex).map(linear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 }
}

function lab(hex) {
  const [r, g, b] = rgb(hex).map(linear)
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883
  const f = (value) => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

function deltaE2000([l1, a1, b1], [l2, a2, b2]) {
  const rad = (degrees) => (degrees * Math.PI) / 180
  const deg = (radians) => (radians * 180) / Math.PI
  const c1 = Math.hypot(a1, b1)
  const c2 = Math.hypot(a2, b2)
  const cBar = (c1 + c2) / 2
  const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)))
  const a1p = (1 + g) * a1
  const a2p = (1 + g) * a2
  const c1p = Math.hypot(a1p, b1)
  const c2p = Math.hypot(a2p, b2)
  const h1p = (deg(Math.atan2(b1, a1p)) + 360) % 360
  const h2p = (deg(Math.atan2(b2, a2p)) + 360) % 360
  const dLp = l2 - l1
  const dCp = c2p - c1p
  let dhp = h2p - h1p
  if (c1p * c2p === 0) dhp = 0
  else if (dhp > 180) dhp -= 360
  else if (dhp < -180) dhp += 360
  const dHp = 2 * Math.sqrt(c1p * c2p) * Math.sin(rad(dhp / 2))
  const lBarP = (l1 + l2) / 2
  const cBarP = (c1p + c2p) / 2
  let hBarP = h1p + h2p
  if (c1p * c2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hBarP = (h1p + h2p) / 2
    else if (h1p + h2p < 360) hBarP = (h1p + h2p + 360) / 2
    else hBarP = (h1p + h2p - 360) / 2
  }
  const t = 1 - 0.17 * Math.cos(rad(hBarP - 30)) + 0.24 * Math.cos(rad(2 * hBarP))
    + 0.32 * Math.cos(rad(3 * hBarP + 6)) - 0.20 * Math.cos(rad(4 * hBarP - 63))
  const dTheta = 30 * Math.exp(-(((hBarP - 275) / 25) ** 2))
  const rc = 2 * Math.sqrt(cBarP ** 7 / (cBarP ** 7 + 25 ** 7))
  const sl = 1 + (0.015 * (lBarP - 50) ** 2) / Math.sqrt(20 + (lBarP - 50) ** 2)
  const sc = 1 + 0.045 * cBarP
  const sh = 1 + 0.015 * cBarP * t
  const rt = -Math.sin(rad(2 * dTheta)) * rc
  return Math.sqrt(
    (dLp / sl) ** 2 + (dCp / sc) ** 2 + (dHp / sh) ** 2 + rt * (dCp / sc) * (dHp / sh)
  )
}

describe("category palette", () => {
  it("has 12 unique six-digit hex colours in both themes", () => {
    for (const palette of [CATEGORY_PALETTE, CATEGORY_PALETTE_DARK]) {
      expect(palette).toHaveLength(12)
      expect(new Set(palette).size).toBe(12)
      for (const color of palette) expect(color).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  })

  it("meets 3:1 against every surface in its own theme", () => {
    const themes = tokenMap()
    const surfaces = ["bg", "surface", "surface-2", "surface-3"]
    const failures = []
    for (const [themeName, palette] of [["light", CATEGORY_PALETTE], ["dark", CATEGORY_PALETTE_DARK]]) {
      const tokens = themes[themeName]
      for (const surface of surfaces) {
        const background = tokens[surface]
        for (const color of palette) {
          const ratio = contrast(color, background)
          if (ratio < 3) failures.push(`${themeName}: ${color} on --${surface}: ${ratio.toFixed(2)}`)
        }
      }
    }
    expect(failures).toEqual([])
  })

  it("keeps every pair perceptually distinct (CIEDE2000 >= 12)", () => {
    for (const palette of [CATEGORY_PALETTE, CATEGORY_PALETTE_DARK]) {
      const labs = palette.map(lab)
      let minimum = Infinity
      for (let i = 0; i < labs.length; i += 1) {
        for (let j = i + 1; j < labs.length; j += 1) {
          minimum = Math.min(minimum, deltaE2000(labs[i], labs[j]))
        }
      }
      expect(minimum).toBeGreaterThanOrEqual(12)
    }
  })

  it("keeps OKLCH chroma moderate", () => {
    for (const palette of [CATEGORY_PALETTE, CATEGORY_PALETTE_DARK]) {
      for (const color of palette) {
        const { C } = oklch(color)
        expect(C).toBeGreaterThanOrEqual(0.05)
        expect(C).toBeLessThanOrEqual(0.09)
      }
    }
  })

  it("resolves stored light colours to dark counterparts", () => {
    expect(resolveCategoryColor(CATEGORY_PALETTE[2], "light")).toBe(CATEGORY_PALETTE[2])
    expect(resolveCategoryColor(CATEGORY_PALETTE[2], "dark")).toBe(CATEGORY_PALETTE_DARK[2])
    expect(resolveCategoryColor("#123456", "dark")).toBe("#123456")
  })
})
