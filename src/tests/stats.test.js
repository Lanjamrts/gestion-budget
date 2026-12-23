import { describe, it, expect } from "vitest"
import {
  summarize,
  budgetStatus,
  byCategory,
  byDay,
  dailyHeatmap,
  history,
  savingsRate,
  averageDailySpend,
  topCategories,
  compare,
  projectedMonthSpend,
  filterByPeriod,
  matchesPeriod,
  accountBalances,
  netWorth,
  categoryBreakdown,
  biggestCategoryChange,
  topExpenses,
  cumulativeSavings,
  categoryEvolution,
} from "../lib/stats.js"

const tx = (overrides) => ({
  id: "t1",
  type: "expense",
  amount: 1000,
  categoryId: "groceries",
  note: "x",
  date: "2026-05-10",
  accountId: "acc1",
  createdAt: "2026-05-10T10:00:00Z",
  updatedAt: "2026-05-10T10:00:00Z",
  ...overrides,
})

const transactions = [
  tx({ id: "t1", type: "income", amount: 300000, categoryId: "salary", date: "2026-05-01" }),
  tx({ id: "t2", type: "expense", amount: 120000, categoryId: "housing", date: "2026-05-02" }),
  tx({ id: "t3", type: "expense", amount: 8500, categoryId: "groceries", date: "2026-05-10" }),
  tx({ id: "t4", type: "expense", amount: 8500, categoryId: "groceries", date: "2026-05-11" }),
  tx({ id: "t5", type: "expense", amount: 4500, categoryId: "transport", date: "2026-05-12" }),
  tx({ id: "t6", type: "income", amount: 50000, categoryId: "freelance", date: "2026-05-18" }),
  tx({ id: "t7", type: "expense", amount: 12000, categoryId: "shopping", date: "2026-05-20" }),
  tx({ id: "t8", type: "expense", amount: 30000, categoryId: "housing", date: "2026-04-25" }),
  tx({ id: "t9", type: "transfer", amount: 20000, categoryId: "other", accountId: "acc1", date: "2026-05-05", transferDirection: "out" }),
  tx({ id: "t10", type: "transfer", amount: 20000, categoryId: "other", accountId: "acc2", date: "2026-05-05", transferDirection: "in" }),
]

describe("matchesPeriod / filterByPeriod", () => {
  it("filters by month key", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    expect(may.map((t) => t.id)).toEqual(["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t9", "t10"])
  })
  it("matchesPeriod respects transfers too", () => {
    expect(matchesPeriod(transactions[0], { kind: "month", key: "2026-05" })).toBe(true)
    expect(matchesPeriod(transactions[7], { kind: "month", key: "2026-05" })).toBe(false)
  })
})

describe("summarize", () => {
  it("excludes transfers by default", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const totals = summarize(may)
    expect(totals.income).toBe(350000)
    expect(totals.expense).toBe(153500)
    expect(totals.balance).toBe(196500)
  })
  it("includes transfers when requested", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const totals = summarize(may, { includeTransfers: true })
    expect(totals.income).toBe(350000)
    expect(totals.expense).toBe(153500)
  })
})

describe("byCategory", () => {
  it("groups expenses by category", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    expect(byCategory(may, "expense")).toEqual({
      housing: 120000, groceries: 17000, transport: 4500, shopping: 12000,
    })
  })
})

describe("byDay", () => {
  it("aggregates per day ascending", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const days = byDay(may)
    expect(days[0]).toMatchObject({ date: "2026-05-01", income: 300000, expense: 0, net: 300000 })
    const day10 = days.find((d) => d.date === "2026-05-10")
    expect(day10.expense).toBe(8500)
  })
})

describe("dailyHeatmap", () => {
  it("fills every day of the month with zeros", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const heat = dailyHeatmap(may, "2026-05")
    expect(heat).toHaveLength(31)
    expect(heat[0]).toMatchObject({ date: "2026-05-01", amount: 0 })
    const d10 = heat.find((d) => d.date === "2026-05-10")
    expect(d10.amount).toBe(8500)
  })
})

describe("history", () => {
  it("returns the last N months ascending", () => {
    const h = history(transactions, { months: 3, endKey: "2026-05" })
    expect(h.map((e) => e.key)).toEqual(["2026-03", "2026-04", "2026-05"])
    expect(h[2].income).toBe(350000)
    expect(h[1].expense).toBe(30000)
  })
})

describe("history twelve-month series", () => {
  it("ends at the selected month and includes empty and current partial months", () => {
    const sample = [
      tx({ id: "h1", type: "income", amount: 350000, date: "2026-01-05" }),
      tx({ id: "h2", type: "expense", amount: 120000, date: "2026-01-08" }),
      tx({ id: "h3", type: "expense", amount: 45000, date: "2025-08-10" }),
      tx({ id: "h4", type: "income", amount: 200000, date: "2026-02-01" }),
    ]
    const series = history(sample, { months: 12, endKey: "2026-01" })
    expect(series).toHaveLength(12)
    expect(series[0].key).toBe("2025-02")
    expect(series[11].key).toBe("2026-01")
    expect(series.find((row) => row.key === "2025-12")).toMatchObject({ income: 0, expense: 0, net: 0 })
    expect(series.find((row) => row.key === "2025-08")).toMatchObject({ income: 0, expense: 45000, net: -45000 })
    expect(series[11]).toMatchObject({ key: "2026-01", income: 350000, expense: 120000, net: 230000 })
    expect(series.some((row) => row.key === "2026-02")).toBe(false)
  })
})

describe("savingsRate", () => {
  it("is zero when no income", () => {
    expect(savingsRate({ income: 0, expense: 100, balance: -100 })).toBe(0)
  })
  it("computes a percentage", () => {
    expect(savingsRate({ income: 300000, expense: 150000, balance: 150000 })).toBe(50)
  })
})

describe("averageDailySpend", () => {
  it("uses elapsed days for the current month", () => {
    // 2026-05-15 → 15 days, May expense 153500 → 10233
    expect(averageDailySpend(transactions, { kind: "month", key: "2026-05" }, "2026-05-15")).toBe(10233)
  })
  it("uses all days for a past month", () => {
    // April expense 30000 over 30 days → 1000
    expect(averageDailySpend(transactions, { kind: "month", key: "2026-04" }, "2026-05-15")).toBe(1000)
  })
})

describe("topCategories", () => {
  it("ranks descending with percent", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const top = topCategories(byCategory(may, "expense"), 2)
    expect(top[0].categoryId).toBe("housing")
    expect(top[0].amount).toBe(120000)
  })
})

describe("compare", () => {
  it("computes absolute and percent change", () => {
    const c = compare({ income: 300, expense: 200, balance: 100 }, { income: 200, expense: 100, balance: 100 })
    expect(c.income.absolute).toBe(100)
    expect(c.income.percent).toBe(50)
    expect(c.expense.percent).toBe(100)
    expect(c.balance.percent).toBe(0)
  })
})

describe("budgetStatus", () => {
  it("reports no limit for null, undefined or zero limits", () => {
    expect(budgetStatus(5000, null).state).toBe("no-limit")
    expect(budgetStatus(5000, undefined).state).toBe("no-limit")
    expect(budgetStatus(5000, 0).state).toBe("no-limit")
  })

  it("is on track below 80 percent", () => {
    expect(budgetStatus(7999, 10000)).toMatchObject({ state: "under", remaining: 2001 })
  })

  it("is approaching from 80 percent up to below 100", () => {
    expect(budgetStatus(8000, 10000)).toMatchObject({ state: "warning", remaining: 2000 })
    expect(budgetStatus(9999, 10000)).toMatchObject({ state: "warning", remaining: 1 })
  })

  it("is exactly reached at 100 percent and has no overrun amount", () => {
    const status = budgetStatus(10000, 10000)
    expect(status).toMatchObject({ state: "reached", ratio: 1, remaining: 0 })
    expect(status.over).toBeUndefined()
  })

  it("is over by the positive difference above 100 percent", () => {
    expect(budgetStatus(10001, 10000)).toMatchObject({ state: "over", over: 1 })
    expect(budgetStatus(12500, 10000)).toMatchObject({ state: "over", over: 2500 })
  })
})

describe("projectedMonthSpend", () => {
  it("projects linearly", () => {
    expect(projectedMonthSpend(10000, 10, 30)).toBe(30000)
  })
})

describe("accountBalances / netWorth", () => {
  const accounts = [
    { id: "acc1", openingBalance: 100000 },
    { id: "acc2", openingBalance: 50000 },
  ]
  it("computes balances with transfer legs", () => {
    const may = filterByPeriod(transactions, { kind: "month", key: "2026-05" })
    const balances = accountBalances(accounts, may)
    // acc1: 100000 + 300000 + 50000 (income) - 120000 - 8500 - 8500 - 4500 - 12000 (expense) - 20000 (transfer out)
    expect(balances.acc1).toBe(276500)
    // acc2: 50000 + 20000 transfer in
    expect(balances.acc2).toBe(70000)
  })
  it("net worth excludes archived by default", () => {
    const withArchived = [...accounts, { id: "acc3", openingBalance: 999999, archived: true }]
    expect(netWorth(withArchived, transactions)).toBe(316500)
    expect(netWorth(withArchived, transactions, { includeArchived: true })).toBe(1316499)
  })
})

describe("categoryBreakdown / biggestChange / topExpenses", () => {
  it("breaks down with delta vs previous month", () => {
    const breakdown = categoryBreakdown(transactions, "2026-05", [
      { id: "housing" }, { id: "groceries" },
    ])
    const housing = breakdown.find((b) => b.categoryId === "housing")
    expect(housing.amount).toBe(120000)
    expect(housing.previous).toBe(30000)
    expect(housing.delta).toBe(90000)
  })
  it("biggest change", () => {
    const breakdown = categoryBreakdown(transactions, "2026-05", [
      { id: "housing" }, { id: "groceries" },
    ])
    expect(biggestCategoryChange(breakdown).categoryId).toBe("housing")
  })
  it("top expenses", () => {
    const top = topExpenses(transactions, 3)
    expect(top.map((t) => t.id)).toEqual(["t2", "t8", "t7"])
  })
})

describe("cumulativeSavings", () => {
  it("accumulates net rows from zero in order", () => {
    const points = cumulativeSavings([
      { key: "2026-01", net: 100 },
      { key: "2026-02", net: -40 },
      { key: "2026-03", net: 10 },
    ])
    expect(points).toEqual([
      { key: "2026-01", value: 100 },
      { key: "2026-02", value: 60 },
      { key: "2026-03", value: 70 },
    ])
  })

  it("falls back to income minus expense and handles empty input", () => {
    expect(cumulativeSavings([{ key: "2026-01", income: 500, expense: 200 }])).toEqual([{ key: "2026-01", value: 300 }])
    expect(cumulativeSavings([])).toEqual([])
    expect(cumulativeSavings()).toEqual([])
  })
})

describe("categoryEvolution", () => {
  const series = [
    tx({ id: "e1", amount: 1000, categoryId: "housing", date: "2026-04-05" }),
    tx({ id: "e2", amount: 2000, categoryId: "housing", date: "2026-05-05" }),
    tx({ id: "e3", amount: 500, categoryId: "groceries", date: "2026-05-06" }),
    tx({ id: "e4", amount: 999, categoryId: "groceries", date: "2026-02-01" }),
    tx({ id: "i1", type: "income", amount: 9000, categoryId: "salary", date: "2026-05-01" }),
    tx({ id: "tr", type: "transfer", amount: 700, categoryId: "housing", date: "2026-05-02" }),
  ]

  it("returns monthly expense buckets per top category over the window", () => {
    const evolution = categoryEvolution(series, { months: 3, endKey: "2026-05" })
    expect(evolution).toEqual([
      { categoryId: "housing", values: [0, 1000, 2000], total: 3000 },
      { categoryId: "groceries", values: [0, 0, 500], total: 500 },
    ])
  })

  it("honours count and categoryIds filters", () => {
    const all = categoryEvolution(series, { months: 4, endKey: "2026-05", count: 1 })
    expect(all.map((item) => item.categoryId)).toEqual(["housing"])
    const only = categoryEvolution(series, { months: 4, endKey: "2026-05", categoryIds: ["groceries"] })
    expect(only).toEqual([{ categoryId: "groceries", values: [999, 0, 0, 500], total: 1499 }])
  })

  it("returns an empty array when nothing matches", () => {
    expect(categoryEvolution([], { months: 3, endKey: "2026-05" })).toEqual([])
  })
})
