import { describe, it, expect } from "vitest"
import {
  toMinor,
  fromMinor,
  formatMoney,
  formatMoneyParts,
  currencyDigits,
  isCurrencyCode,
  formatNumber,
  formatSigned,
} from "../lib/money.js"

describe("currencyDigits", () => {
  it("returns 2 for EUR/USD", () => {
    expect(currencyDigits("EUR")).toBe(2)
    expect(currencyDigits("USD")).toBe(2)
  })
  it("returns 0 for JPY and MGA", () => {
    expect(currencyDigits("JPY")).toBe(0)
    expect(currencyDigits("MGA")).toBe(0)
  })
  it("defaults to 2 for unknown codes", () => {
    expect(currencyDigits("XXX")).toBe(2)
  })
})

describe("isCurrencyCode", () => {
  it("validates ISO 4217 codes", () => {
    expect(isCurrencyCode("EUR")).toBe(true)
    expect(isCurrencyCode("eur")).toBe(false)
    expect(isCurrencyCode("EURO")).toBe(false)
    expect(isCurrencyCode(123)).toBe(false)
  })
})

describe("toMinor", () => {
  it("parses plain integers and decimals with a dot", () => {
    expect(toMinor("12.50", "EUR")).toBe(1250)
    expect(toMinor("12", "EUR")).toBe(1200)
  })
  it("parses a comma as decimal separator", () => {
    expect(toMinor("12,50", "EUR")).toBe(1250)
  })
  it("treats spaces and apostrophes as thousands separators", () => {
    expect(toMinor("1 234,56", "EUR")).toBe(123456)
    expect(toMinor("1'234.56", "EUR")).toBe(123456)
  })
  it("handles both separators: last one is decimal", () => {
    expect(toMinor("1.234,56", "EUR")).toBe(123456)
    expect(toMinor("1,234.56", "EUR")).toBe(123456)
  })
  it("rounds half up using string arithmetic", () => {
    expect(toMinor("1.005", "EUR")).toBe(101)
    expect(toMinor("1.004", "EUR")).toBe(100)
    expect(toMinor("0.005", "EUR")).toBe(1)
  })
  it("handles 0-decimal currencies without creating cents", () => {
    expect(toMinor("1200", "JPY")).toBe(1200)
    expect(toMinor("1200", "MGA")).toBe(1200)
  })
  it("accepts numbers and signs", () => {
    expect(toMinor(12.5, "EUR")).toBe(1250)
    expect(toMinor("-42,50", "EUR")).toBe(-4250)
  })
  it("returns NaN for unparseable input", () => {
    expect(toMinor("", "EUR")).toBeNaN()
    expect(toMinor("abc", "EUR")).toBeNaN()
    expect(toMinor(null, "EUR")).toBeNaN()
  })
})

describe("fromMinor", () => {
  it("converts minor units back to major units", () => {
    expect(fromMinor(1250, "EUR")).toBe(12.5)
    expect(fromMinor(1200, "JPY")).toBe(1200)
    expect(fromMinor(-4250, "EUR")).toBe(-42.5)
  })
})

describe("formatMoney", () => {
  it("formats with the locale currency", () => {
    expect(formatMoney(1250, "EUR", "fr-FR")).toContain("12,50")
    expect(formatMoney(1250, "EUR", "en-US")).toContain("12.50")
  })
  it("omits decimals for 0-decimal currencies", () => {
    expect(formatMoney(1200, "JPY", "en-US")).toBe("¥1,200")
  })
})

describe("formatMoneyParts", () => {
  it("splits integer and fraction", () => {
    const parts = formatMoneyParts(1250, "EUR", "fr-FR")
    expect(parts.integer).toContain("12")
    expect(parts.fraction).toBe("50")
    expect(parts.negative).toBe(false)
  })
  it("marks negatives", () => {
    const parts = formatMoneyParts(-1250, "EUR", "fr-FR")
    expect(parts.negative).toBe(true)
  })
})

describe("formatNumber", () => {
  it("groups thousands", () => {
    expect(formatNumber(1234.5, "fr-FR")).toContain("234,5")
  })
})

describe("formatSigned", () => {
  it("produces a single sign for expenses, income and transfers", () => {
    expect(formatSigned(4735, "expense", "EUR", "fr-FR")).toBe("−47,35 €")
    expect(formatSigned(-4735, "expense", "EUR", "fr-FR")).toBe("−47,35 €")
    expect(formatSigned(15000, "income", "EUR", "fr-FR")).toBe("+150,00 €")
    expect(formatSigned(45000, "transfer", "EUR", "fr-FR", "out")).toBe("−450,00 €")
    expect(formatSigned(45000, "transfer", "EUR", "fr-FR", "in")).toBe("+450,00 €")
    expect(formatSigned(NaN, "expense")).toBe("")
  })
})
