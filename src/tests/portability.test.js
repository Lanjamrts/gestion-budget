import { describe, it, expect } from "vitest"
import {
  exportTransactionsCSV,
  parseTransactionsCSV,
  splitDuplicates,
  transactionCsvRows,
} from "../lib/portability.js"
import { createDefaultState, STORAGE_KEY, serializeState, SCHEMA_VERSION } from "../lib/schema.js"

const categories = [
  { id: "groceries", name: "Alimentation", type: "expense" },
  { id: "salary", name: "Salaire", type: "income" },
]
const accounts = [{ id: "account-default" }]

const tx = {
  id: "tx-1",
  type: "expense",
  amount: 1250,
  categoryId: "groceries",
  accountId: "account-default",
  note: 'Courses; "bio"\navec saut de ligne',
  date: "2026-05-10",
  createdAt: "2026-05-10T10:00:00.000Z",
  updatedAt: "2026-05-10T10:00:00.000Z",
}

describe("CSV export/import round trip", () => {
  it("escapes quotes, separators and newlines and imports them back", () => {
    const csv = exportTransactionsCSV([tx], categories, ";", "EUR")
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toContain('"Courses; ""bio""\navec saut de ligne"')
    const parsed = parseTransactionsCSV(csv, { categories, accounts, separator: ";", currency: "EUR" })
    expect(parsed.errors).toEqual([])
    expect(parsed.drafts).toHaveLength(1)
    expect(parsed.drafts[0].amount).toBe(1250)
    expect(parsed.drafts[0].note).toBe(tx.note)
    expect(parsed.drafts[0].type).toBe("expense")
    expect(parsed.drafts[0].categoryId).toBe("groceries")
  })

  it("supports the comma separator and 0-decimal currencies", () => {
    const zero = { ...tx, amount: 5000, note: "Taxi, ville" }
    const csv = exportTransactionsCSV([zero], categories, ",", "MGA")
    const parsed = parseTransactionsCSV(csv, { categories, accounts, separator: ",", currency: "MGA" })
    expect(parsed.drafts[0].amount).toBe(5000)
    expect(parsed.drafts[0].note).toBe("Taxi, ville")
  })

  it("rejects invalid rows and reports their line", () => {
    const csv = "Date;Type;Category;Account;Note;Amount\nnot-a-date;expense;Alimentation;account-default;x;10\n2026-05-10;expense;Alimentation;account-default;ok;abc"
    const parsed = parseTransactionsCSV(csv, { categories, accounts, separator: ";", currency: "EUR" })
    expect(parsed.drafts).toHaveLength(0)
    expect(parsed.errors).toEqual(["row-2:invalid", "row-3:invalid"])
  })

  it("detects duplicates against existing and within the file", () => {
    const draft = { ...tx }
    const result = splitDuplicates([draft, { ...draft }, { ...draft, note: "autre" }], [tx])
    expect(result.duplicates).toHaveLength(2)
    expect(result.fresh).toHaveLength(1)
  })

  it("builds rows with signed amounts and transfer direction", () => {
    const rows = transactionCsvRows(
      [
        { ...tx, amount: 2000, type: "income", categoryId: "salary" },
        { ...tx, transferDirection: "in", type: "transfer" },
      ],
      categories,
      "EUR"
    )
    expect(rows[1][1]).toBe("income")
    expect(rows[1][5]).toBe(20)
    expect(rows[2][1]).toBe("transfer-in")
  })
})

describe("stored backup sanity", () => {
  it("serialises with the schema version", () => {
    const state = createDefaultState()
    const parsed = JSON.parse(serializeState(state))
    expect(parsed.version).toBe(SCHEMA_VERSION)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
