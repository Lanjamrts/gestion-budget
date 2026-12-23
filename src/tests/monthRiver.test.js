import { describe, it, expect } from "vitest"
import { monthRiver, dayFraction, fractionToDay, riverDayLabel } from "../lib/monthRiver.js"

const tx = (date, type, amount) => ({
  id: `${date}-${type}-${amount}`, date, type, amount,
  categoryId: "other", accountId: "acc", note: "", createdAt: "x", updatedAt: "x",
})

describe("monthRiver", () => {
  const budgets = { total: { default: 200000, byMonth: {} }, defaults: {}, byMonth: {} }

  it("accumulates income and expenses per day and builds the pace line", () => {
    const river = monthRiver({
      transactions: [
        tx("2026-12-01", "income", 300000),
        tx("2026-12-01", "expense", 2000),
        tx("2026-12-03", "expense", 5000),
        tx("2026-12-03", "transfer", 9000),
      ],
      budgets,
      month: "2026-12",
    })
    expect(river.days).toHaveLength(31)
    expect(river.days[0]).toMatchObject({ cumIncome: 300000, cumExpense: 2000 })
    expect(river.days[2]).toMatchObject({ cumIncome: 300000, cumExpense: 7000, pace: Math.round(200000 * 3 / 31) })
    expect(river.totalBudget).toBe(200000)
    expect(river.max).toBe(300000)
  })

  it("uses the month-specific total budget and stops at asOfDay", () => {
    const river = monthRiver({
      transactions: [],
      budgets: { ...budgets, total: { default: 200000, byMonth: { "2026-12": 310000 } } },
      month: "2026-12",
      asOfDay: 5,
    })
    expect(river.days).toHaveLength(5)
    expect(river.totalBudget).toBe(310000)
    expect(river.days[4].pace).toBe(50000)
  })

  it("derives a budget from category defaults when no total limit exists", () => {
    const river = monthRiver({
      transactions: [],
      budgets: { total: { default: null, byMonth: {} }, defaults: { a: 10000, b: null }, byMonth: {} },
      month: "2026-12",
    })
    expect(river.totalBudget).toBe(10000)
    expect(river.max).toBe(10000)
  })

  it("maps pointer fractions and day positions consistently", () => {
    expect(dayFraction(1, 31)).toBe(0)
    expect(dayFraction(31, 31)).toBe(1)
    expect(fractionToDay(0, 31)).toBe(1)
    expect(fractionToDay(1, 31)).toBe(31)
    expect(fractionToDay(0.5, 31)).toBe(16)
    expect(riverDayLabel("2026-12-22", "fr-FR")).toContain("22")
  })
})
