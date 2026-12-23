/** CSV/JSON portability helpers: row building, column mapping, duplicate detection. */
import { exportCSV, importCSV, detectSeparator } from "./csv.js"
import { fromMinor, toMinor } from "./money.js"
import { isValidISODate } from "./dates.js"

const HEADERS = ["Date", "Type", "Category", "Account", "Note", "Amount"]

/**
 * Build CSV rows for transactions.
 * @param {import("./schema.js").Transaction[]} transactions
 * @param {Array<{id: string, name: string, nameKey?: string}>} categories
 * @returns {Array<Array<string|number>>}
 */
export function transactionCsvRows(transactions, categories, currency = "EUR") {
  const byId = new Map(categories.map((category) => [category.id, category]))
  return [
    HEADERS,
    ...transactions.map((tx) => [
      tx.date,
      tx.type === "transfer" ? (tx.transferDirection === "in" ? "transfer-in" : "transfer-out") : tx.type,
      byId.get(tx.categoryId)?.name || tx.categoryId,
      tx.accountId,
      tx.note,
      fromMinor(tx.type === "expense" ? -tx.amount : tx.amount, currency),
    ]),
  ]
}

/**
 * Serialise transactions to CSV with a BOM and the configured separator.
 * @param {import("./schema.js").Transaction[]} transactions
 * @param {Array<{id: string, name: string}>} categories
 * @param {";"|","} [separator=";"]
 * @returns {string}
 */
export function exportTransactionsCSV(transactions, categories, separator = ";", currency = "EUR") {
  return exportCSV(transactionCsvRows(transactions, categories, currency), { separator })
}

/**
 * Resolve a header name to a canonical column key.
 * @param {string} header
 * @returns {string|null}
 */
function canonicalHeader(header) {
  const value = String(header).trim().toLowerCase()
  const map = {
    date: "date", type: "type",
    category: "category", catégorie: "category", categoria: "category",
    account: "account", compte: "account",
    note: "note", description: "note",
    amount: "amount", montant: "amount",
  }
  return map[value] || null
}

/**
 * @param {import("./schema.js").Transaction} tx
 * @returns {string}
 */
export function duplicateSignature(tx) {
  return `${tx.date}|${tx.type}|${tx.amount}|${tx.note.trim().toLowerCase()}|${tx.categoryId}`
}

/**
 * Parse an imported CSV into validated transaction drafts.
 * @param {string} text
 * @param {{categories: Array<{id: string, name: string}>, accounts: Array<{id: string}>, separator?: ";"|",", currency?: string, mapping?: Record<string, string>}} options
 * @returns {{drafts: import("./schema.js").Transaction[], errors: string[], headers: string[]}}
 */
export function parseTransactionsCSV(text, { categories, accounts, separator, currency = "EUR", mapping = {} } = {}) {
  const selectedSeparator = separator || detectSeparator(text)
  const parsed = importCSV(text, { separator: selectedSeparator, header: true })
  const errors = [...parsed.errors]
  const columns = parsed.headers.map((header) => canonicalHeader(mapping[header] || header))
  const get = (row, key) => {
    const index = columns.indexOf(key)
    return index >= 0 ? (row[index] || "").trim() : ""
  }
  const categoryByName = new Map(categories.map((category) => [category.name.toLowerCase(), category.id]))
  const defaultAccount = accounts[0]?.id || "account-default"
  const drafts = []

  parsed.rows.forEach((row, index) => {
    const date = get(row, "date")
    const rawType = get(row, "type").toLowerCase()
    const type = rawType.startsWith("income") ? "income" : rawType.startsWith("expense") ? "expense" : "transfer"
    const categoryName = get(row, "category").toLowerCase()
    const categoryId = categories.find((c) => c.id === get(row, "category"))?.id
      || categoryByName.get(categoryName)
      || categories.find((c) => c.type === type)?.id
      || "other"
    const rawAmount = get(row, "amount").replace(/\s/g, "").replace(",", ".")
    const amount = toMinor(rawAmount, currency)
    if (!isValidISODate(date) || !Number.isSafeInteger(amount) || amount === 0) {
      errors.push(`row-${index + 2}:invalid`)
      return
    }
    drafts.push({
      date,
      type,
      amount: Math.abs(amount),
      categoryId,
      accountId: accounts.find((a) => a.id === get(row, "account"))?.id || defaultAccount,
      note: get(row, "note"),
    })
  })

  return { drafts, errors, headers: parsed.headers }
}

/**
 * Split drafts into new items and duplicates of existing transactions.
 * @param {import("./schema.js").Transaction[]} drafts
 * @param {import("./schema.js").Transaction[]} existing
 * @returns {{fresh: import("./schema.js").Transaction[], duplicates: import("./schema.js").Transaction[]}}
 */
export function splitDuplicates(drafts, existing) {
  const known = new Set(existing.map(duplicateSignature))
  const seen = new Set()
  const fresh = []
  const duplicates = []
  for (const draft of drafts) {
    const signature = duplicateSignature(draft)
    if (known.has(signature) || seen.has(signature)) duplicates.push(draft)
    else { seen.add(signature); fresh.push(draft) }
  }
  return { fresh, duplicates }
}
