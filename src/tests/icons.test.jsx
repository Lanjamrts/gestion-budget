import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { Icon, ICON_NAMES } from "../ui/Icon.jsx"

const srcDir = resolve(process.cwd(), "src")

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) return entry === "tests" ? [] : walk(full)
    return /\.(js|jsx)$/.test(entry) ? [full] : []
  })
}

function referencedIconNames() {
  const names = new Set()
  for (const file of walk(srcDir)) {
    const source = readFileSync(file, "utf8")
    if (file.endsWith(".jsx")) {
      for (const match of source.matchAll(/\bname=["']([A-Za-z][\w-]*)["']/g)) names.add(match[1])
    }
    for (const match of source.matchAll(/\bicon:\s*["']([A-Za-z][\w-]*)["']/g)) names.add(match[1])
  }
  return [...names].sort()
}

describe("icon set coverage", () => {
  it("defines every icon name referenced in the source", () => {
    const missing = referencedIconNames().filter((name) => !ICON_NAMES.includes(name))
    expect(missing).toEqual([])
  })

  it("renders an svg for every defined icon name", () => {
    for (const name of ICON_NAMES) {
      const markup = renderToStaticMarkup(<Icon name={name} />)
      expect(markup, `icon ${name}`).toContain("<svg")
    }
  })
})
