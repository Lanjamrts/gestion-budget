import { describe, it, expect } from "vitest"
import { monthInsights, typography } from "../lib/insights.js"

const tx = (date, type, amount, categoryId = "other") => ({
  id: `${date}-${type}-${amount}-${categoryId}`, date, type, amount,
  categoryId, accountId: "a", note: "", createdAt: "x", updatedAt: "x",
})
const categories = [{ id: "groceries", name: "Alimentation", nameKey: "category.groceries" }]

describe("insights", () => {
  it("describes a spending drop and the category that drove it in French", () => {
    const sentences = monthInsights({
      transactions: [
        tx("2026-11-05", "income", 300000, "salary"),
        tx("2026-11-10", "expense", 100000, "groceries"),
        tx("2026-12-01", "income", 300000, "salary"),
        tx("2026-12-10", "expense", 40000, "groceries"),
      ],
      categories,
      month: "2026-12",
      currency: "EUR",
      locale: "fr",
    })
    expect(sentences.length).toBeGreaterThanOrEqual(2)
    expect(sentences[0].segments.map((s) => s.text).join("")).toContain("60")
    expect(sentences[0].segments.some((s) => s.emphasis === "amount")).toBe(true)
    expect(sentences[1].segments.map((s) => s.text).join("")).toContain("Alimentation")
  })

  it("handles increases, sparse data and English pluralisation", () => {
    const sparse = monthInsights({ transactions: [tx("2026-12-01", "expense", 1000)], month: "2026-12", locale: "en" })
    expect(sparse).toHaveLength(1)
    expect(sparse[0].segments[0].text).toMatch(/first transactions/)

    const increased = monthInsights({
      transactions: [
        tx("2026-11-01", "income", 300000, "salary"),
        tx("2026-11-10", "expense", 50000, "groceries"),
        tx("2026-12-01", "income", 300000, "salary"),
        tx("2026-12-10", "expense", 120000, "groceries"),
      ],
      categories,
      month: "2026-12",
      locale: "en",
    })
    expect(increased[0].segments.map((s) => s.text).join("")).toContain("more")
    expect(increased[1].segments.map((s) => s.text).join("")).toContain("more")
    expect(increased.length).toBeLessThanOrEqual(3)
  })

  it("applies French narrow no-break space before high punctuation", () => {
    expect(typography("Regardez : oui !", "fr")).toContain("\u202f:")
    expect(typography("Regardez : oui !", "fr")).toContain("\u202f!")
    expect(typography("Look: yes!", "en")).toBe("Look: yes!")
  })
})
