import { describe, it, expect } from "vitest"
import {
  createDefaultState,
  SCHEMA_VERSION,
  STORAGE_KEY,
  BACKUP_KEY,
  LEGACY_KEYS,
  validateState,
  validateTransaction,
  validateCategory,
  validateAccount,
  validateGoal,
  validateRecurring,
  validateSettings,
  validateBudgets,
  migrateLegacy,
  loadState,
  saveState,
  serializeState,
  parseBackup,
  isStorageAvailable,
  DEFAULT_CATEGORIES,
} from "../lib/schema.js"

const baseTransaction = {
  id: "t1",
  type: "expense",
  amount: 1250,
  categoryId: "groceries",
  note: "Milk",
  date: "2026-05-10",
  accountId: "account-default",
  createdAt: "2026-05-10T10:00:00.000Z",
  updatedAt: "2026-05-10T10:00:00.000Z",
}

function makeStorage(records = {}) {
  const store = { ...records }
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value) },
    removeItem: (key) => { delete store[key] },
    ...records,
  }
}

describe("createDefaultState", () => {
  it("has no transactions and version set", () => {
    const state = createDefaultState()
    expect(state.version).toBe(SCHEMA_VERSION)
    expect(state.transactions).toEqual([])
    expect(state.settings.onboardingDone).toBe(false)
    expect(state.accounts).toHaveLength(1)
    expect(state.categories.some((c) => c.type === "income")).toBe(true)
    expect(state.categories.some((c) => c.type === "expense")).toBe(true)
    expect(state.settings.theme).toBe("light")
  })
})

describe("theme settings", () => {
  it("keeps an existing saved theme and defaults missing ones to light", () => {
    for (const theme of ["light", "dark", "system"]) {
      expect(validateSettings({ theme }).theme).toBe(theme)
    }
    expect(validateSettings({}).theme).toBe("light")
    expect(validateSettings({ theme: "bogus" }).theme).toBe("light")
  })
  it("preserves a saved theme when loading existing storage", () => {
    const state = createDefaultState()
    state.settings.theme = "dark"
    const storage = makeStorage({ [STORAGE_KEY]: serializeState(state) })
    expect(loadState(storage).state.settings.theme).toBe("dark")
  })
  it("keeps explicit legacy themes and defaults a missing legacy theme to light", () => {
    const withDark = makeStorage({ [LEGACY_KEYS.transactions]: "[]", [LEGACY_KEYS.theme]: "dark" })
    expect(migrateLegacy(withDark).state.settings.theme).toBe("dark")
    const withoutTheme = makeStorage({ [LEGACY_KEYS.transactions]: "[]" })
    expect(migrateLegacy(withoutTheme).state.settings.theme).toBe("light")
  })
})

describe("validateTransaction", () => {
  it("accepts a valid transaction", () => {
    const result = validateTransaction(baseTransaction, ["account-default"], ["groceries"])
    expect(result).toMatchObject({ id: "t1", amount: 1250, type: "expense" })
  })
  it("drops unknown category and repairs to 'other'", () => {
    const issues = []
    const result = validateTransaction({ ...baseTransaction, categoryId: "nope" }, ["account-default"], ["groceries", "other"], issues)
    expect(result.categoryId).toBe("other")
    expect(issues.some((i) => i.includes("unknown-category"))).toBe(true)
  })
  it("rejects missing id, invalid amount, bad date", () => {
    const issues = []
    expect(validateTransaction({ ...baseTransaction, id: "" }, ["account-default"], ["groceries"], issues)).toBeNull()
    expect(validateTransaction({ ...baseTransaction, amount: -5 }, ["account-default"], ["groceries"], issues)).toBeNull()
    expect(validateTransaction({ ...baseTransaction, date: "2026-02-30" }, ["account-default"], ["groceries"], issues)).toBeNull()
    expect(validateTransaction({ ...baseTransaction, type: "weird" }, ["account-default"], ["groceries"], issues)).toBeNull()
  })
})

describe("validateCategory / validateAccount / validateGoal / validateRecurring", () => {
  const issues = []
  it("validates a category", () => {
    expect(validateCategory({ id: "c", name: "X", type: "expense", order: 1 }, issues)).toMatchObject({ id: "c", archived: false })
  })
  it("validates an account", () => {
    expect(validateAccount({ id: "a", name: "Bank", type: "bank", openingBalance: 1000 }, issues)).toMatchObject({ id: "a", openingBalance: 1000 })
  })
  it("validates a goal", () => {
    expect(validateGoal({ id: "g", name: "Goal", target: 5000, saved: 1000 }, issues)).toMatchObject({ id: "g", target: 5000, saved: 1000 })
  })
  it("validates a recurring rule", () => {
    expect(validateRecurring({ id: "r", type: "expense", amount: 1000, categoryId: "groceries", accountId: "acc", note: "n", frequency: "monthly", startDate: "2026-01-01" }, issues)).toMatchObject({ id: "r", frequency: "monthly" })
  })
  it("rejects invalid settings currency/locale", () => {
    const issues = []
    const s = validateSettings({ locale: "xx", currency: "NOPE" }, issues)
    expect(s.locale).toBe("fr")
    expect(s.currency).toBe("EUR")
  })
})

describe("validateBudgets", () => {
  it("coerces invalid limits to null", () => {
    const issues = []
    const b = validateBudgets({ defaults: { groceries: "not-a-number" }, byMonth: { "2026-13": { groceries: 100 } } }, issues)
    expect(b.defaults.groceries).toBeNull()
    expect(b.byMonth).toEqual({})
    expect(issues.some((i) => i.includes("invalid-month-key"))).toBe(true)
  })
})

describe("validateState", () => {
  it("drops malformed transactions and repairs references", () => {
    const result = validateState({
      transactions: [
        baseTransaction,
        { ...baseTransaction, id: "t2", amount: "not-a-number" },
        { ...baseTransaction, id: "t3", categoryId: "missing" },
      ],
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      accounts: [{ id: "account-default", name: "Acc", type: "bank", openingBalance: 0 }],
    })
    expect(result.state.transactions).toHaveLength(2)
    expect(result.state.transactions.find((t) => t.id === "t3").categoryId).toBe("other")
    expect(result.repaired).toBe(true)
  })
  it("restores missing income/expense categories", () => {
    const result = validateState({
      transactions: [],
      categories: [{ id: "x", name: "X", type: "expense" }],
      accounts: [{ id: "account-default", name: "Acc", type: "bank", openingBalance: 0 }],
    })
    expect(result.state.categories.some((c) => c.type === "income")).toBe(true)
  })
})

describe("migrateLegacy", () => {
  it("converts float amounts to minor units and maps legacy categories", () => {
    const storage = makeStorage({
      [LEGACY_KEYS.transactions]: JSON.stringify([
        { id: "l1", type: "income", amount: 3000, category: "autre", note: "Salaire", date: "2026-05-01" },
        { id: "l2", type: "expense", amount: 1200, category: "loyer", note: "Loyer", date: "2026-05-02" },
      ]),
      [LEGACY_KEYS.limits]: JSON.stringify({ loyer: 1200, food: 400 }),
      [LEGACY_KEYS.theme]: "dark",
    })
    const result = migrateLegacy(storage, { currency: "EUR" })
    expect(result.found).toBe(true)
    expect(result.backedUp).toBe(true)
    expect(storage.getItem(BACKUP_KEY)).toBeTruthy()
    const tx = result.state.transactions
    expect(tx[0].type).toBe("income")
    expect(tx[0].categoryId).toBe("salary")
    expect(tx[0].amount).toBe(300000)
    expect(tx[1].categoryId).toBe("housing")
    expect(tx[1].amount).toBe(120000)
    expect(result.state.budgets.defaults.housing).toBe(120000)
    expect(result.state.budgets.defaults.groceries).toBe(40000)
    expect(result.state.settings.theme).toBe("dark")
    expect(result.state.settings.onboardingDone).toBe(false)
  })
  it("returns null when nothing legacy exists", () => {
    const storage = makeStorage()
    expect(migrateLegacy(storage).found).toBe(false)
  })
})

describe("loadState", () => {
  it("loads from current schema storage", () => {
    const storage = makeStorage({ [STORAGE_KEY]: serializeState(createDefaultState()) })
    const result = loadState(storage)
    expect(result.source).toBe("storage")
    expect(result.migrated).toBe(false)
  })
  it("migrates from legacy when no current state", () => {
    const storage = makeStorage({ [LEGACY_KEYS.transactions]: JSON.stringify([baseTransaction]) })
    const result = loadState(storage)
    expect(result.source).toBe("legacy")
    expect(result.migrated).toBe(true)
  })
  it("falls back to default when storage is unavailable", () => {
    const storage = { getItem: () => { throw new Error("nope") } }
    const result = loadState(storage)
    expect(result.source).toBe("default")
    expect(result.state.transactions).toEqual([])
  })
})

describe("saveState", () => {
  it("writes and reports ok", () => {
    const storage = makeStorage()
    const result = saveState(createDefaultState(), storage)
    expect(result.ok).toBe(true)
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).version).toBe(SCHEMA_VERSION)
  })
  it("reports an error when storage fails", () => {
    const storage = makeStorage()
    storage.setItem = () => { throw new Error("quota") }
    const result = saveState(createDefaultState(), storage)
    expect(result.ok).toBe(false)
    expect(result.error).toBe("quota")
  })
})

describe("parseBackup", () => {
  it("parses a valid backup", () => {
    const result = parseBackup(serializeState(createDefaultState()))
    expect(result.state).not.toBeNull()
    expect(result.error).toBeNull()
  })
  it("rejects invalid json", () => {
    expect(parseBackup("not json").state).toBeNull()
    expect(parseBackup("not json").error).toBe("backup:invalid-json")
  })
})

describe("isStorageAvailable", () => {
  it("returns true for a working storage", () => {
    expect(isStorageAvailable(makeStorage())).toBe(true)
  })
  it("returns false when storage throws", () => {
    expect(isStorageAvailable({ setItem: () => { throw new Error("no") } })).toBe(false)
  })
})
