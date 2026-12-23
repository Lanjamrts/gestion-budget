import { describe, it, expect } from "vitest"
import { parseQuickAdd } from "../lib/quickAdd.js"
import { answer } from "../lib/bot.js"

const data = { settings: { currency: "MGA", locale: "fr" }, transactions: [], accounts: [{ id: "a", name: "Courant" }], recurring: [], budgets: {} }
const categories = [{ id: "transport", name: "Transport", type: "expense" }]

describe("assistant", () => {
  it("keeps ariary amounts whole", () => {
    for (const text of ["transport 5000", "transport 5 000 Ar", "transport 5.000"]) {
      expect(parseQuickAdd(text, { categories, currency: "MGA" }).amount).toBe(5000)
    }
    expect(parseQuickAdd("transport 5", { categories }).amount).toBe(500)
  })
  it("proposes an entry and answers a question", () => {
    const context = { data, categories, today: "2026-12-23" }
    expect(answer("ajoute transport 5000", context).draft.amount).toBe(5000)
    expect(answer("combien ai-je dépensé ?", context).text).toContain("Dépenses")
  })
})
