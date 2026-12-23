import { describe, it, expect, afterEach } from "vitest"
import {
  t,
  getLocale,
  setLocale,
  getLocaleSnapshot,
  money,
  number,
  date,
  monthLabel,
  getCurrencyOptions,
  intlLocale,
  compactCurrency,
} from "../lib/i18n.js"

afterEach(() => setLocale("fr"))

describe("locale state", () => {
  it("starts in French", () => {
    setLocale("fr")
    expect(getLocale()).toBe("fr")
    expect(getLocaleSnapshot()).toBe("fr")
  })
  it("switches to English", () => {
    setLocale("en")
    expect(getLocale()).toBe("en")
    expect(document.documentElement.lang).toBe("en")
  })
  it("ignores unknown locales", () => {
    setLocale("fr")
    setLocale("de")
    expect(getLocale()).toBe("fr")
  })
  it("maps to full Intl locales", () => {
    expect(intlLocale("fr")).toBe("fr-FR")
    expect(intlLocale("en")).toBe("en-US")
  })
})

describe("t", () => {
  it("translates a key", () => {
    expect(t("common.save")).toBe("Enregistrer")
    setLocale("en")
    expect(t("common.save")).toBe("Save")
  })
  it("interpolates params", () => {
    expect(t("budget.over", { amount: "10 €" })).toContain("10 €")
  })
  it("selects plural forms", () => {
    setLocale("fr")
    expect(t("transaction.deleteConfirm", { count: 1 })).toContain("1 transaction")
    expect(t("transaction.deleteConfirm", { count: 3 })).toContain("3 transactions")
    setLocale("en")
    expect(t("import.rowsFound", { count: 1 })).toContain("1 row")
    expect(t("import.rowsFound", { count: 2 })).toContain("2 rows")
  })
  it("falls back to the key when missing", () => {
    expect(t("missing.key")).toBe("missing.key")
  })
})

describe("compactCurrency", () => {
  it("formats compact major-unit values in the active locale", () => {
    setLocale("fr")
    expect(compactCurrency(1200, "EUR")).toMatch(/1,2/)
    setLocale("en")
    expect(compactCurrency(1200, "EUR")).toMatch(/1\.2/)
    expect(compactCurrency(Number.NaN, "EUR")).toMatch(/0/)
  })
})

describe("formatting wrappers", () => {
  it("money", () => {
    setLocale("fr")
    expect(money(1250, "EUR")).toContain("12,50")
    setLocale("en")
    expect(money(1250, "EUR")).toContain("12.50")
  })
  it("number", () => {
    expect(number(12.34, 1)).toContain("12,3")
  })
  it("date and monthLabel", () => {
    expect(date("2026-05-01")).toContain("mai")
    expect(monthLabel("2026-05")).toContain("mai")
    setLocale("en")
    expect(monthLabel("2026-05")).toContain("May")
  })
})

describe("getCurrencyOptions", () => {
  it("returns sorted currency options including EUR", () => {
    const options = getCurrencyOptions("en")
    expect(options.some((o) => o.code === "EUR")).toBe(true)
    expect(options.length).toBeGreaterThan(10)
  })
  it("uses the fallback list when Intl.supportedValuesOf is absent", () => {
    const original = Intl.supportedValuesOf
    try {
      Intl.supportedValuesOf = undefined
      const options = getCurrencyOptions("en")
      expect(options.some((o) => o.code === "EUR")).toBe(true)
      expect(options.length).toBeGreaterThan(10)
    } finally {
      Intl.supportedValuesOf = original
    }
  })
  it("falls back to codes when Intl.DisplayNames throws", () => {
    const original = Intl.DisplayNames
    try {
      Intl.DisplayNames = function Broken() { throw new Error("no") }
      const options = getCurrencyOptions("fr")
      expect(options.length).toBeGreaterThan(0)
      expect(options[0].label).toBe(options[0].code)
    } finally {
      Intl.DisplayNames = original
    }
  })
})
