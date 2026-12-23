import { describe, expect, it } from "vitest"
import { fuzzyFilter, fuzzyScore } from "../lib/fuzzy.js"

describe("fuzzyScore", () => {
  it("prefers exact prefix matches over scattered subsequences", () => {
    expect(fuzzyScore("bud", "Budgets")).toBeGreaterThan(fuzzyScore("bud", "Ajouter un budget"))
    expect(fuzzyScore("rst", "Restaurants")).toBeGreaterThan(0)
  })

  it("is accent insensitive and rejects non-subsequences", () => {
    expect(fuzzyScore("epargne", "Épargne")).toBeGreaterThan(0)
    expect(fuzzyScore("xyz", "Transactions")).toBe(-1)
    expect(fuzzyScore("", "anything")).toBe(0)
  })
})

describe("fuzzyFilter", () => {
  it("sorts by score", () => {
    const result = fuzzyFilter("tr", ["Budget", "Transactions", "Transport"], (item) => item)
    expect(result[0]).toBe("Transactions")
    expect(result).toContain("Transport")
    expect(result).not.toContain("Budget")
  })
})

describe("fuzzyScore — edge cases", () => {
  it("rewards word-boundary and contiguous matches", () => {
    expect(fuzzyScore("cat", "category")).toBeGreaterThan(fuzzyScore("cat", "certificate"))
  })
  it("is case insensitive", () => {
    expect(fuzzyScore("BUD", "budgets")).toBe(fuzzyScore("bud", "Budgets"))
  })
  it("rejects characters in the wrong order", () => {
    expect(fuzzyScore("cba", "abc")).toBe(-1)
  })
  it("handles multibyte accented queries", () => {
    expect(fuzzyScore("épargne", "Mon épargne")).toBeGreaterThan(0)
  })
})

describe("fuzzyFilter — edge cases", () => {
  it("returns every item for an empty query in original order", () => {
    expect(fuzzyFilter("", ["B", "A"], (item) => item)).toEqual(["B", "A"])
  })
  it("drops items with no match", () => {
    expect(fuzzyFilter("zzz", ["Budget", "Transactions"], (item) => item)).toEqual([])
  })
  it("prefers a prefix match over a scattered match", () => {
    expect(fuzzyFilter("tr", ["Mon transport", "Transactions"], (item) => item)[0]).toBe("Transactions")
  })
})
