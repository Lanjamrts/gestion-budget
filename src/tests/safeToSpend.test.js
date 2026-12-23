import { describe, it, expect } from "vitest"
import { safeToSpend, scheduledDatesInMonth } from "../lib/safeToSpend.js"

const tx = (date, type, amount, extra = {}) => ({
  id: `${date}-${type}-${amount}-${extra.recurringId || ""}`, date, type, amount,
  categoryId: "other", accountId: "checking", note: "", createdAt: "x", updatedAt: "x", ...extra,
})
const accounts = [
  { id: "checking", name: "Checking", type: "bank" },
  { id: "savings", name: "Savings", type: "savings" },
]
const budgets = { total: { default: 100000, byMonth: {} }, defaults: {}, byMonth: {} }

describe("scheduledDatesInMonth", () => {
  it("handles monthly, weekly and yearly rules without double-counting generated entries", () => {
    const rule = { id: "r1", type: "expense", amount: 1000, frequency: "monthly", startDate: "2026-01-17" }
    expect(scheduledDatesInMonth(rule, "2026-12")).toEqual(["2026-12-17"])
    expect(scheduledDatesInMonth(rule, "2026-12", new Set(["r1:2026-12-17"]))).toEqual([])
    const weekly = { ...rule, id: "r2", frequency: "weekly", startDate: "2026-12-01" }
    expect(scheduledDatesInMonth(weekly, "2026-12")).toEqual([
      "2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29",
    ])
    const yearly = { ...rule, id: "r3", frequency: "yearly", startDate: "2025-12-05" }
    expect(scheduledDatesInMonth(yearly, "2026-12")).toEqual(["2026-12-05"])
    expect(scheduledDatesInMonth(yearly, "2026-11")).toEqual([])
  })
})

describe("safeToSpend", () => {
  it("divides the conservative allowance by remaining days, floored at zero", () => {
    const result = safeToSpend({
      transactions: [
        tx("2026-12-01", "income", 200000),
        tx("2026-12-02", "expense", 30000),
      ],
      budgets,
      accounts,
      month: "2026-12",
      asOfDay: 10,
    })
    expect(result.incomeExpected).toBe(200000)
    expect(result.spent).toBe(30000)
    expect(result.budgetHeadroom).toBe(70000)
    expect(result.remainingDays).toBe(22)
    expect(result.left).toBe(70000)
    expect(result.daily).toBe(Math.floor(70000 / 22))
  })

  it("subtracts upcoming recurring bills and planned savings and never double-counts", () => {
    const result = safeToSpend({
      transactions: [
        tx("2026-12-01", "income", 300000),
        tx("2026-12-03", "expense", 100000),
        tx("2026-12-05", "transfer", 45000, { transferId: "t1", transferDirection: "out" }),
        tx("2026-12-05", "transfer", 45000, { transferId: "t1", transferDirection: "in", accountId: "savings" }),
      ],
      budgets: { total: { default: null, byMonth: {} }, defaults: {}, byMonth: {} },
      accounts,
      recurring: [
        { id: "r-income", type: "income", amount: 100000, frequency: "monthly", startDate: "2026-12-20" },
        { id: "r-bill", type: "expense", amount: 20000, frequency: "monthly", startDate: "2026-12-25" },
        { id: "r-paid", type: "expense", amount: 100000, frequency: "monthly", startDate: "2026-12-03" },
      ],
      month: "2026-12",
      asOfDay: 10,
    })
    expect(result.incomeExpected).toBe(400000)
    expect(result.remainingBills).toBe(20000)
    expect(result.budgetedSavings).toBe(45000)
    expect(result.left).toBe(400000 - 100000 - 20000 - 45000)
    expect(result.daily).toBe(Math.floor(235000 / 22))
  })

  it("floors at zero when spending exceeds resources and handles invalid months", () => {
    const result = safeToSpend({
      transactions: [tx("2026-12-01", "expense", 500000)],
      budgets, accounts, month: "2026-12", asOfDay: 20,
    })
    expect(result.left).toBe(0)
    expect(result.daily).toBe(0)
    const empty = safeToSpend({ month: "bogus" })
    expect(empty.daily).toBe(0)
    expect(empty.remainingDays).toBe(30)
  })
})
