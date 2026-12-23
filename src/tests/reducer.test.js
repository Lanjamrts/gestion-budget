import { describe, it, expect, beforeEach } from "vitest"
import { reducer, ACTIONS, createInitialStoreState } from "../store/reducer.js"
import { createDefaultState } from "../lib/schema.js"

const base = createInitialStoreState()

function tx(overrides) {
  return {
    id: "tx-1",
    type: "expense",
    amount: 1000,
    categoryId: "groceries",
    accountId: "account-default",
    note: "x",
    date: "2026-05-10",
    createdAt: "2026-05-10T10:00:00.000Z",
    updatedAt: "2026-05-10T10:00:00.000Z",
    ...overrides,
  }
}

describe("hydration", () => {
  it("HYDRATE sets data and marks hydrated", () => {
    const next = reducer(base, { type: ACTIONS.HYDRATE, payload: { data: createDefaultState() } })
    expect(next.hydrated).toBe(true)
    expect(next.data.version).toBe(2)
  })
  it("SET_STORAGE_ERROR", () => {
    const next = reducer(base, { type: ACTIONS.SET_STORAGE_ERROR, payload: { error: "quota" } })
    expect(next.storageError).toBe("quota")
  })
  it("SET_STORAGE_AVAILABLE", () => {
    const next = reducer(base, { type: ACTIONS.SET_STORAGE_AVAILABLE, payload: { available: false } })
    expect(next.storageAvailable).toBe(false)
  })
})

describe("transactions", () => {
  let state
  beforeEach(() => {
    state = reducer(base, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx() } })
  })
  it("ADD_TRANSACTION adds and sorts", () => {
    expect(state.data.transactions).toHaveLength(1)
    const second = reducer(state, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx({ id: "tx-2", date: "2026-05-11" }) } })
    expect(second.data.transactions[0].id).toBe("tx-2")
  })
  it("UPDATE_TRANSACTION", () => {
    const next = reducer(state, { type: ACTIONS.UPDATE_TRANSACTION, payload: { id: "tx-1", patch: { note: "y", updatedAt: "2026-05-11T10:00:00.000Z" } } })
    expect(next.data.transactions[0].note).toBe("y")
    expect(next.data.transactions[0].updatedAt).toBe("2026-05-11T10:00:00.000Z")
  })
  it("DELETE_TRANSACTION records lastDeleted", () => {
    const next = reducer(state, { type: ACTIONS.DELETE_TRANSACTION, payload: { id: "tx-1" } })
    expect(next.data.transactions).toHaveLength(0)
    expect(next.lastDeleted.transaction.id).toBe("tx-1")
    expect(next.lastDeleted.index).toBe(0)
  })
  it("RESTORE_LAST_DELETED reinserts at index", () => {
    const deleted = reducer(state, { type: ACTIONS.DELETE_TRANSACTION, payload: { id: "tx-1" } })
    const restored = reducer(deleted, { type: ACTIONS.RESTORE_LAST_DELETED })
    expect(restored.data.transactions).toHaveLength(1)
    expect(restored.lastDeleted).toBeNull()
  })
  it("BULK_DELETE removes many", () => {
    const s2 = reducer(state, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx({ id: "tx-2" }) } })
    const next = reducer(s2, { type: ACTIONS.BULK_DELETE, payload: { ids: ["tx-1", "tx-2"] } })
    expect(next.data.transactions).toHaveLength(0)
  })
  it("BULK_CATEGORY changes category", () => {
    const next = reducer(state, { type: ACTIONS.BULK_CATEGORY, payload: { ids: ["tx-1"], categoryId: "housing" } })
    expect(next.data.transactions[0].categoryId).toBe("housing")
  })
})

describe("categories", () => {
  const cat = { id: "c1", name: "Test", nameKey: "cat.test", icon: "package", color: "#7A6F5F", type: "expense", archived: false, order: 0 }
  it("ADD / UPDATE / MOVE / ARCHIVE / DELETE with reassignment", () => {
    let s = reducer(base, { type: ACTIONS.ADD_CATEGORY, payload: { category: cat } })
    expect(s.data.categories).toHaveLength(16)
    s = reducer(s, { type: ACTIONS.UPDATE_CATEGORY, payload: { id: "c1", patch: { name: "Renamed" } } })
    expect(s.data.categories.find((c) => c.id === "c1").name).toBe("Renamed")
    s = reducer(s, { type: ACTIONS.MOVE_CATEGORY, payload: { id: "c1", direction: "up" } })
    s = reducer(s, { type: ACTIONS.ARCHIVE_CATEGORY, payload: { id: "c1", archived: true } })
    expect(s.data.categories.find((c) => c.id === "c1").archived).toBe(true)
    const withTx = reducer(base, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx({ categoryId: "c1" }) } })
    const removed = reducer(withTx, { type: ACTIONS.DELETE_CATEGORY, payload: { id: "c1", reassignTo: "other" } })
    expect(removed.data.categories.find((c) => c.id === "c1")).toBeUndefined()
    expect(removed.data.transactions[0].categoryId).toBe("other")
    expect(removed.data.budgets.defaults.c1).toBeUndefined()
  })
})

describe("budgets", () => {
  it("SET_BUDGET default and per-month", () => {
    let s = reducer(base, { type: ACTIONS.SET_BUDGET, payload: { categoryId: "groceries", limit: 40000 } })
    expect(s.data.budgets.defaults.groceries).toBe(40000)
    s = reducer(s, { type: ACTIONS.SET_BUDGET, payload: { categoryId: "groceries", limit: null } })
    expect(s.data.budgets.defaults.groceries).toBeUndefined()
    s = reducer(s, { type: ACTIONS.SET_BUDGET, payload: { categoryId: "groceries", limit: 50000, month: "2026-06" } })
    expect(s.data.budgets.byMonth["2026-06"].groceries).toBe(50000)
  })
  it("SET_TOTAL_BUDGET", () => {
    let s = reducer(base, { type: ACTIONS.SET_TOTAL_BUDGET, payload: { limit: 200000 } })
    expect(s.data.budgets.total.default).toBe(200000)
    s = reducer(s, { type: ACTIONS.SET_TOTAL_BUDGET, payload: { limit: 300000, month: "2026-06" } })
    expect(s.data.budgets.total.byMonth["2026-06"]).toBe(300000)
  })
  it("COPY_BUDGETS copies a month", () => {
    const s = reducer(base, {
      type: ACTIONS.SET_BUDGET,
      payload: { categoryId: "groceries", limit: 40000, month: "2026-04" },
    })
    const next = reducer(s, { type: ACTIONS.COPY_BUDGETS, payload: { fromMonth: "2026-04", toMonth: "2026-05" } })
    expect(next.data.budgets.byMonth["2026-05"].groceries).toBe(40000)
  })
})

describe("accounts", () => {
  it("ADD / UPDATE / ARCHIVE", () => {
    let s = reducer(base, { type: ACTIONS.ADD_ACCOUNT, payload: { account: { id: "acc-2", name: "Cash", type: "cash", openingBalance: 5000 } } })
    expect(s.data.accounts).toHaveLength(2)
    s = reducer(s, { type: ACTIONS.UPDATE_ACCOUNT, payload: { id: "acc-2", patch: { openingBalance: 7000 } } })
    expect(s.data.accounts.find((a) => a.id === "acc-2").openingBalance).toBe(7000)
    s = reducer(s, { type: ACTIONS.ARCHIVE_ACCOUNT, payload: { id: "acc-2", archived: true } })
    expect(s.data.accounts.find((a) => a.id === "acc-2").archived).toBe(true)
  })
})

describe("goals", () => {
  const goal = { id: "g1", name: "Trip", target: 50000, saved: 0, color: "#4F7A6A", contributions: [] }
  it("ADD / UPDATE / DELETE / CONTRIBUTE / WITHDRAW", () => {
    let s = reducer(base, { type: ACTIONS.ADD_GOAL, payload: { goal } })
    expect(s.data.goals).toHaveLength(1)
    s = reducer(s, { type: ACTIONS.CONTRIBUTE_GOAL, payload: { id: "g1", amount: 10000, contribution: { id: "c1", amount: 10000, date: "2026-05-01" } } })
    expect(s.data.goals[0].saved).toBe(10000)
    s = reducer(s, { type: ACTIONS.WITHDRAW_GOAL, payload: { id: "g1", amount: 3000, contribution: { id: "c2", amount: -3000, date: "2026-05-02" } } })
    expect(s.data.goals[0].saved).toBe(7000)
    s = reducer(s, { type: ACTIONS.DELETE_GOAL, payload: { id: "g1" } })
    expect(s.data.goals).toHaveLength(0)
  })
})

describe("recurring", () => {
  const rule = { id: "r1", type: "expense", amount: 1000, categoryId: "groceries", accountId: "acc", note: "n", frequency: "monthly", startDate: "2026-01-01" }
  it("ADD / UPDATE / DELETE / MARK_GENERATED", () => {
    let s = reducer(base, { type: ACTIONS.ADD_RECURRING, payload: { rule } })
    expect(s.data.recurring).toHaveLength(1)
    s = reducer(s, { type: ACTIONS.UPDATE_RECURRING, payload: { id: "r1", patch: { amount: 2000 } } })
    expect(s.data.recurring[0].amount).toBe(2000)
    s = reducer(s, { type: ACTIONS.MARK_GENERATED, payload: { id: "r1", date: "2026-05-01" } })
    expect(s.data.recurring[0].lastGeneratedDate).toBe("2026-05-01")
    s = reducer(s, { type: ACTIONS.DELETE_RECURRING, payload: { id: "r1" } })
    expect(s.data.recurring).toHaveLength(0)
  })
})

describe("settings / onboarding / demo / clear / import", () => {
  it("UPDATE_SETTINGS / COMPLETE_ONBOARDING", () => {
    let s = reducer(base, { type: ACTIONS.UPDATE_SETTINGS, payload: { patch: { locale: "en" } } })
    expect(s.data.settings.locale).toBe("en")
    s = reducer(s, { type: ACTIONS.COMPLETE_ONBOARDING, payload: { locale: "fr", currency: "EUR", demo: null } })
    expect(s.data.settings.onboardingDone).toBe(true)
  })
  it("CLEAR_ALL resets", () => {
    const s = reducer(base, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx() } })
    const next = reducer(s, { type: ACTIONS.CLEAR_ALL })
    expect(next.data.transactions).toHaveLength(0)
    expect(next.data.settings.onboardingDone).toBe(true)
    expect(next.data.settings.workspace).toBe("user")
    expect(next.lastDeleted).toBeNull()
  })
  it("IMPORT_STATE replace vs merge", () => {
    const s = reducer(base, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx() } })
    const replaced = reducer(s, { type: ACTIONS.IMPORT_STATE, payload: { data: createDefaultState(), mode: "replace" } })
    expect(replaced.data.transactions).toHaveLength(0)
    const merged = reducer(s, { type: ACTIONS.IMPORT_STATE, payload: { data: createDefaultState(), mode: "merge" } })
    expect(merged.data.transactions).toHaveLength(1)
  })
})
