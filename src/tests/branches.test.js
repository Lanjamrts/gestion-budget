import { describe, it, expect } from "vitest"
import { createId } from "../lib/id.js"
import {
  parseISODate, toISODate, monthKey, addMonths, shiftMonthKey, startOfMonth,
  endOfMonth, monthRange, daysInMonthKey, formatMonthLabel, formatDate,
  startOfWeek, daysBetween, isValidISODate, daysInMonth, isLeapYear,
} from "../lib/dates.js"
import { toMinor, fromMinor, formatMoney, formatMoneyParts, currencyDigits } from "../lib/money.js"
import { exportCSV, importCSV } from "../lib/csv.js"
import {
  validateState, validateTransaction, validateCategory, validateAccount,
  validateGoal, validateRecurring, validateBudgets, validateSettings,
  migrateLegacy, loadState, parseBackup, LEGACY_KEYS,
} from "../lib/schema.js"
import {
  matchesPeriod, averageDailySpend, topCategories, compare, accountBalances,
  categoryBreakdown, biggestCategoryChange, filterByPeriod, summarize,
} from "../lib/stats.js"
import { reducer, ACTIONS, createInitialStoreState } from "../store/reducer.js"
import { createDefaultState } from "../lib/schema.js"

describe("edge branches: dates", () => {
  it("accepts a Date object and a month key", () => {
    expect(toISODate(parseISODate(new Date(2026, 4, 15)))).toBe("2026-05-15")
    expect(toISODate(parseISODate("2026-05"))).toBe("2026-05-01")
    expect(isValidISODate("2026-05")).toBe(false)
  })
  it("handles invalid inputs", () => {
    expect(toISODate(new Date("nope"))).toBeNull()
    expect(monthKey("bad")).toBeNull()
    expect(addMonths("bad", 1)).toBeNull()
    expect(shiftMonthKey("bad", 1)).toBeNull()
    expect(startOfMonth("bad")).toBeNull()
    expect(endOfMonth("bad")).toBeNull()
    expect(monthRange("bad")).toBeNull()
    expect(daysInMonthKey("bad")).toBe(0)
    expect(formatMonthLabel("bad")).toBe("")
    expect(formatDate("bad")).toBe("")
    expect(startOfWeek("bad")).toBeNull()
    expect(daysBetween("bad", "2026-05-01")).toBe(0)
    expect(daysInMonth(2026, 13)).toBe(0)
    expect(isLeapYear(1900)).toBe(false)
    expect(isLeapYear(2000)).toBe(true)
  })
})

describe("edge branches: money", () => {
  it("handles NaN in formatters", () => {
    expect(formatMoney(NaN)).toBe("")
    expect(formatMoneyParts(NaN).integer).toBe("")
  })
  it("handles multiple dots", () => {
    expect(toMinor("1.234.567,89", "EUR")).toBe(123456789)
  })
  it("handles unknown currency in fromMinor", () => {
    expect(fromMinor(100, "XXX")).toBe(1)
    expect(currencyDigits("XXX")).toBe(2)
  })
  it("falls back gracefully when Intl.NumberFormat throws", () => {
    const original = Intl.NumberFormat
    try {
      Intl.NumberFormat = function Broken() { throw new Error("no") }
      expect(formatMoney(1250, "EUR", "fr-FR")).toContain("12.5")
      expect(formatMoneyParts(1250, "EUR", "fr-FR").integer).toBe("12.5")
      expect(currencyDigits("EUR")).toBe(2)
    } finally {
      Intl.NumberFormat = original
    }
  })
})

describe("edge branches: csv", () => {
  it("rejects invalid separators", () => {
    expect(() => exportCSV([["a"]], { separator: "|" })).toThrow()
    expect(() => importCSV("a|b", { separator: "|" })).toThrow()
  })
  it("supports header=false and empty rows", () => {
    const result = importCSV("a;b\r\n1;2", { header: false })
    expect(result.headers).toEqual([])
    expect(result.rows).toEqual([["a", "b"], ["1", "2"]])
    expect(importCSV("").rows).toEqual([])
  })
})

describe("edge branches: schema", () => {
  const acc = ["account-default"]
  const cats = ["groceries", "other", "other-income"]
  it("rejects non-object root and non-object settings/budgets", () => {
    expect(validateState(null).issues).toContain("root:not-object")
    expect(validateSettings(null).locale).toBe("fr")
    expect(validateBudgets(null).defaults).toEqual({})
  })
  it("validators reject malformed items", () => {
    const issues = []
    expect(validateTransaction(null, acc, cats, issues)).toBeNull()
    expect(validateTransaction({ ...baseTx(), note: 5 }, acc, cats, issues).note).toBe("")
    expect(validateCategory(null, issues)).toBeNull()
    expect(validateAccount(null, issues)).toBeNull()
    expect(validateGoal({ ...baseTx(), id: "g", name: "g", target: -1 }, issues)).toBeNull()
    expect(validateGoal({ id: "g", name: "g", target: 100, contributions: [{ amount: "x", date: "bad" }] }, issues).contributions).toEqual([])
    expect(validateRecurring({ id: "r", type: "bad", amount: 10, startDate: "2026-01-01" }, issues)).toBeNull()
    expect(validateRecurring({ id: "r", type: "expense", amount: 10, startDate: "bad" }, issues)).toBeNull()
    expect(validateRecurring(null, issues)).toBeNull()
  })
  it("repairs transaction account and drops invalid entries", () => {
    const issues = []
    const result = validateTransaction({ ...baseTx(), accountId: "nope" }, acc, cats, issues)
    expect(result.accountId).toBe("account-default")
    expect(issues).toContain("transaction:unknown-account")
    expect(validateTransaction({ ...baseTx(), amount: 0 }, acc, cats, issues)).toBeNull()
    expect(validateTransaction({ ...baseTx(), date: "bad" }, acc, cats, issues)).toBeNull()
    expect(validateTransaction({ ...baseTx(), id: "" }, acc, cats, issues)).toBeNull()
  })
  it("migrates with invalid theme and backup failure", () => {
    const storage = {
      getItem: (key) => (key === LEGACY_KEYS.theme ? "weird" : key === LEGACY_KEYS.transactions ? "not json" : null),
      setItem: () => { throw new Error("fail") },
    }
    const result = migrateLegacy(storage)
    expect(result.backedUp).toBe(false)
    expect(result.state.settings.theme).toBe("light")
  })
  it("loadState handles corrupted current storage", () => {
    const storage = {
      getItem: (key) => (key === "budget-state-v1" ? "not json" : null),
      setItem: () => {},
    }
    expect(loadState(storage).source).toBe("default")
  })
  it("parseBackup rejects wrong shape", () => {
    expect(parseBackup('{"foo":1}').error).toBe("backup:invalid-shape")
    expect(parseBackup("").state).toBeNull()
  })
})

function baseTx() {
  return {
    id: "t", type: "expense", amount: 100, categoryId: "groceries",
    note: "x", date: "2026-05-01", accountId: "account-default",
    createdAt: "x", updatedAt: "x",
  }
}

describe("edge branches: stats", () => {
  const txs = [baseTx()]
  it("matchesPeriod handles every kind", () => {
    expect(matchesPeriod(txs[0], { kind: "months", keys: ["2026-05"] })).toBe(true)
    expect(matchesPeriod(txs[0], { kind: "range", start: "2026-05-01", end: "2026-05-31" })).toBe(true)
    expect(matchesPeriod(txs[0], { kind: "year", year: 2026 })).toBe(true)
    expect(matchesPeriod(txs[0], { kind: "all" })).toBe(true)
    expect(matchesPeriod(txs[0], null)).toBe(false)
    expect(matchesPeriod(null, { kind: "all" })).toBe(false)
  })
  it("averageDailySpend handles other period kinds", () => {
    expect(averageDailySpend(txs, { kind: "range", start: "2026-05-01", end: "2026-05-10" })).toBe(10)
    expect(averageDailySpend(txs, { kind: "months", keys: ["2026-05"] })).toBe(3)
    expect(averageDailySpend(txs, { kind: "year", year: 2026 })).toBe(0)
    expect(averageDailySpend(txs, { kind: "all" })).toBe(3)
  })
  it("topCategories / compare / breakdown with empty data", () => {
    expect(topCategories({}, 5)).toEqual([])
    expect(compare(null, null).income.absolute).toBe(0)
    expect(categoryBreakdown([], "2026-05", [])).toEqual([])
    expect(biggestCategoryChange([])).toBeNull()
    expect(summarize([])).toEqual({ income: 0, expense: 0, balance: 0 })
    expect(filterByPeriod([], { kind: "all" })).toEqual([])
  })
  it("accountBalances ignores unknown accounts", () => {
    expect(accountBalances([{ id: "a", openingBalance: 0 }], [{ ...baseTx(), accountId: "missing" }])).toEqual({ a: 0 })
  })
})

describe("edge branches: reducer", () => {
  it("ignores invalid moves and unknown actions", () => {
    const state = createInitialStoreState()
    expect(reducer(state, { type: ACTIONS.MOVE_CATEGORY, payload: { id: "missing", direction: "up" } })).toBe(state)
    expect(reducer(state, { type: "UNKNOWN" })).toBe(state)
    expect(reducer(state, { type: ACTIONS.DELETE_TRANSACTION, payload: { id: "missing" } })).toBe(state)
    expect(reducer(state, { type: ACTIONS.RESTORE_LAST_DELETED })).toBe(state)
  })
  it("HYDRATE carries a storage error", () => {
    const next = reducer(createInitialStoreState(), {
      type: ACTIONS.HYDRATE,
      payload: { data: createDefaultState(), storageError: "boom" },
    })
    expect(next.storageError).toBe("boom")
  })
  it("merge import adds new categories and accounts", () => {
    const state = createInitialStoreState()
    const incoming = createDefaultState()
    incoming.categories.push({ id: "new-cat", name: "New", type: "expense", order: 99 })
    incoming.accounts.push({ id: "new-acc", name: "New", openingBalance: 0 })
    const next = reducer(state, { type: ACTIONS.IMPORT_STATE, payload: { data: incoming, mode: "merge" } })
    expect(next.data.categories.some((c) => c.id === "new-cat")).toBe(true)
    expect(next.data.accounts.some((a) => a.id === "new-acc")).toBe(true)
  })
})

describe("edge branches: id fallback", () => {
  it("uses the counter fallback when crypto.randomUUID is absent", () => {
    const original = globalThis.crypto?.randomUUID
    try {
      if (globalThis.crypto) globalThis.crypto.randomUUID = undefined
      const first = createId("x")
      const second = createId("x")
      expect(first.startsWith("x-")).toBe(true)
      expect(first).not.toBe(second)
    } finally {
      if (globalThis.crypto && original) globalThis.crypto.randomUUID = original
    }
  })
})
