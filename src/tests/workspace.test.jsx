import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen, act } from "@testing-library/react"
import {
  detectLocale,
  prepareInitialState,
  readLandingPrefs,
  writeLandingPrefs,
  clearLandingPrefs,
  PREFS_KEY,
  BudgetProvider,
  useBudgetStore,
} from "../store/budgetStore.jsx"
import {
  createDefaultState,
  serializeState,
  validateSettings,
  STORAGE_KEY,
  CORRUPTED_BACKUP_KEY,
  SCHEMA_VERSION,
} from "../lib/schema.js"
import { reducer, ACTIONS, createInitialStoreState } from "../store/reducer.js"
import VirtualList from "../components/VirtualList.jsx"

function makeStorage(records = {}) {
  const store = { ...records }
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value) },
    removeItem: (key) => { delete store[key] },
  }
}

describe("locale detection", () => {
  const original = Object.getOwnPropertyDescriptor(window.navigator, "language")
  afterEach(() => {
    if (original) Object.defineProperty(window.navigator, "language", original)
    else Object.defineProperty(window.navigator, "language", { value: "en-US", configurable: true })
  })

  it("detects French browsers and defaults everything else to English", () => {
    Object.defineProperty(window.navigator, "language", { value: "fr-CA", configurable: true })
    expect(detectLocale()).toBe("fr")
    Object.defineProperty(window.navigator, "language", { value: "de-DE", configurable: true })
    expect(detectLocale()).toBe("en")
    Object.defineProperty(window.navigator, "language", { value: "en-GB", configurable: true })
    expect(detectLocale()).toBe("en")
  })
})

describe("landing preferences", () => {
  it("reads, writes and clears locale and theme patches", () => {
    const storage = makeStorage()
    for (const bad of ["not json", "null", "[]"]) {
      storage.setItem(PREFS_KEY, bad)
      expect(readLandingPrefs(storage)).toBeNull()
    }
    writeLandingPrefs({ locale: "en" }, storage)
    writeLandingPrefs({ theme: "dark", locale: "bogus" }, storage)
    expect(readLandingPrefs(storage)).toEqual({ locale: "en", theme: "dark" })
    clearLandingPrefs(storage)
    expect(readLandingPrefs(storage)).toBeNull()
  })
})

describe("prepareInitialState", () => {
  const now = new Date(2026, 11, 17, 10, 0, 0)

  it("gives a fresh visitor an empty budget with their landing preferences", () => {
    const storage = makeStorage()
    writeLandingPrefs({ locale: "en", theme: "dark" }, storage)
    const { data } = prepareInitialState({ storage, now })
    expect(data.transactions).toEqual([])
    expect(data.settings).toMatchObject({ locale: "en", theme: "dark", workspace: "user" })
  })

  it("discards data left by the old demo but keeps preferences", () => {
    const state = createDefaultState()
    state.settings = { ...state.settings, workspace: "demo", demoMonth: "2026-12", theme: "dark" }
    state.transactions = [{ id: "t", type: "expense", amount: 1, categoryId: "other", accountId: "account-default", note: "", date: "2026-12-01", createdAt: "x", updatedAt: "x" }]
    const { data } = prepareInitialState({ storage: makeStorage({ [STORAGE_KEY]: serializeState(state) }), now })
    expect(data.transactions).toEqual([])
    expect(data.settings).toMatchObject({ workspace: "user", theme: "dark", demoMonth: null })
  })

  it("backs up corrupted storage and reports it", () => {
    const storage = makeStorage({ [STORAGE_KEY]: "{broken" })
    const { data, notice } = prepareInitialState({ storage, now })
    expect(notice).toEqual({ kind: "corrupted", raw: "{broken" })
    expect(storage.getItem(CORRUPTED_BACKUP_KEY)).toBe("{broken")
    expect(data.transactions).toEqual([])
  })

  it("still starts when storage is unavailable", () => {
    const result = prepareInitialState({ storage: null, now })
    expect(result.storageAvailable).toBe(false)
    expect(result.data.transactions).toEqual([])
  })
})

describe("settings repair", () => {
  it("defaults bogus legacy fields", () => {
    expect(validateSettings({ workspace: "admin", tourDone: "yes", demoMonth: "2026-13" }))
      .toMatchObject({ workspace: "user", tourDone: false, demoMonth: null })
  })
})

describe("workspace reducer transitions", () => {
  it("START_EMPTY keeps preferences", () => {
    const initial = createInitialStoreState()
    initial.data.settings.locale = "en"
    const next = reducer(initial, { type: ACTIONS.START_EMPTY })
    expect(next.data.transactions).toEqual([])
    expect(next.data.settings.locale).toBe("en")
  })

  it("RESTORE_SNAPSHOT restores bulk operations exactly once", () => {
    let state = createInitialStoreState()
    const tx = { id: "tx-1", type: "expense", amount: 100, categoryId: "other", accountId: "account-default", note: "n", date: "2026-12-01", createdAt: "x", updatedAt: "x" }
    state = reducer(state, { type: ACTIONS.ADD_TRANSACTION, payload: { transaction: tx } })
    state = reducer(state, { type: ACTIONS.BULK_DELETE, payload: { ids: ["tx-1"] } })
    expect(state.data.transactions).toHaveLength(0)
    expect(state.lastSnapshot?.label).toBe("bulk-delete")
    state = reducer(state, { type: ACTIONS.RESTORE_SNAPSHOT })
    expect(state.data.transactions).toEqual([tx])
    expect(state.lastSnapshot).toBeNull()
  })

  it("SET_NOTICE updates and dismisses notices", () => {
    let state = createInitialStoreState()
    state = reducer(state, { type: ACTIONS.SET_NOTICE, payload: { notice: { kind: "corrupted", raw: "x" } } })
    expect(state.notice).toEqual({ kind: "corrupted", raw: "x" })
    state = reducer(state, { type: ACTIONS.SET_NOTICE, payload: { notice: null } })
    expect(state.notice).toBeNull()
  })
})

describe("two tabs stay in sync", () => {
  beforeEach(() => localStorage.clear())

  it("hydrates from storage events from another tab", async () => {
    const now = createDefaultState()
    now.settings.workspace = "user"
    now.settings.onboardingDone = true
    const tx = { id: "tx-sync", type: "expense", amount: 999, categoryId: "other", accountId: "account-default", note: "From tab A", date: "2026-12-01", createdAt: "x", updatedAt: "x" }
    now.transactions = [tx]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...now, version: SCHEMA_VERSION }))

    function Probe() {
      const { data } = useBudgetStore()
      return <div data-testid="probe">{data.transactions.length}:{data.transactions[0]?.note}</div>
    }
    render(<BudgetProvider><Probe /></BudgetProvider>)
    expect(screen.getByTestId("probe").textContent).toBe("1:From tab A")

    const updated = { ...now, transactions: [] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...updated, version: SCHEMA_VERSION }))
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: STORAGE_KEY,
        storageArea: localStorage,
        newValue: JSON.stringify(updated),
      }))
    })
    expect(screen.getByTestId("probe").textContent).toBe("0:")
  })
})

describe("virtualized transactions list", () => {
  it("renders only a window for thousands of rows", () => {
    const rows = Array.from({ length: 5000 }, (_, index) => ({ id: `row-${index}`, label: `Row ${index}` }))
    const { container } = render(
      <VirtualList
        rows={rows}
        height={600}
        estimate={50}
        rowKey={(row) => row.id}
        rowHeight={() => 50}
        renderRow={(row) => <span>{row.label}</span>}
      />
    )
    expect(screen.getByText("Row 0")).toBeInTheDocument()
    expect(screen.queryByText("Row 4999")).not.toBeInTheDocument()
    expect(container.querySelectorAll("[data-index]").length).toBeLessThan(40)
  })
})
