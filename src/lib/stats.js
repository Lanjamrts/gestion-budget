/**
 * Pure reporting selectors. All amounts are integer minor units; all dates are
 * `YYYY-MM-DD` strings. Nothing here sorts or mutates its inputs.
 */
import {
  monthKey,
  shiftMonthKey,
  daysInMonthKey,
  daysBetween,
  parseMonthKey,
  isValidISODate,
} from "./dates.js"
import { todayLocal } from "./dates.js"

/** @typedef {"income"|"expense"|"transfer"} TransactionType */
/**
 * @typedef {object} Transaction
 * @property {string} id
 * @property {TransactionType} type
 * @property {number} amount positive integer in minor units
 * @property {string} categoryId
 * @property {string} note
 * @property {string} date `YYYY-MM-DD`
 * @property {string} accountId
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {string} [recurringId]
 * @property {string} [transferId]
 * @property {"in"|"out"} [transferDirection]
 */

/**
 * @typedef {{kind: "month", key: string}
 *   |{kind: "months", keys: string[]}
 *   |{kind: "range", start: string, end: string}
 *   |{kind: "year", year: number}
 *   |{kind: "all"}} Period
 */

/**
 * @typedef {object} Totals
 * @property {number} income minor units
 * @property {number} expense minor units
 * @property {number} balance minor units
 */

/**
 * Whether a transaction date falls inside a period.
 * @param {Transaction} transaction
 * @param {Period} period
 * @returns {boolean}
 */
export function matchesPeriod(transaction, period) {
  if (!transaction || !isValidISODate(transaction.date)) return false
  switch (period?.kind) {
    case "month":
      return monthKey(transaction.date) === period.key
    case "months":
      return period.keys.includes(monthKey(transaction.date))
    case "range":
      return transaction.date >= period.start && transaction.date <= period.end
    case "year":
      return transaction.date.startsWith(`${period.year}-`)
    case "all":
      return true
    default:
      return false
  }
}

/**
 * Filter transactions by a period without mutating the input.
 * @param {Transaction[]} transactions
 * @param {Period} period
 * @returns {Transaction[]}
 */
export function filterByPeriod(transactions, period) {
  return transactions.filter((transaction) => matchesPeriod(transaction, period))
}

/**
 * Income / expense / balance totals. Transfers are excluded by default.
 * @param {Transaction[]} transactions
 * @param {{includeTransfers?: boolean}} [options]
 * @returns {Totals}
 */
export function summarize(transactions, { includeTransfers = false } = {}) {
  let income = 0
  let expense = 0
  for (const tx of transactions) {
    if (tx.type === "transfer" && !includeTransfers) continue
    if (tx.type === "income") income += tx.amount
    else if (tx.type === "expense") expense += tx.amount
  }
  return { income, expense, balance: income - expense }
}

/**
 * Expense (or income) totals keyed by category id.
 * @param {Transaction[]} transactions
 * @param {"expense"|"income"} [type="expense"]
 * @returns {Record<string, number>} minor units per category.
 */
export function byCategory(transactions, type = "expense") {
  const result = {}
  for (const tx of transactions) {
    if (tx.type !== type) continue
    result[tx.categoryId] = (result[tx.categoryId] || 0) + tx.amount
  }
  return result
}

/**
 * Per-day income/expense/net, ascending by date.
 * @param {Transaction[]} transactions
 * @returns {Array<{date: string, income: number, expense: number, net: number}>}
 */
export function byDay(transactions) {
  const map = new Map()
  for (const tx of transactions) {
    if (tx.type === "transfer") continue
    if (!map.has(tx.date)) map.set(tx.date, { date: tx.date, income: 0, expense: 0, net: 0 })
    const day = map.get(tx.date)
    if (tx.type === "income") day.income += tx.amount
    else day.expense += tx.amount
  }
  return [...map.values()]
    .map((day) => ({ ...day, net: day.income - day.expense }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * One entry per day of a month, with the day's expense total (0 when none).
 * @param {Transaction[]} transactions
 * @param {string} month month key `YYYY-MM`.
 * @returns {Array<{date: string, amount: number}>}
 */
export function dailyHeatmap(transactions, month) {
  const parsed = parseMonthKey(month)
  if (!parsed) return []
  const totals = {}
  for (const tx of transactions) {
    if (tx.type !== "expense" || monthKey(tx.date) !== month) continue
    totals[tx.date] = (totals[tx.date] || 0) + tx.amount
  }
  const count = daysInMonthKey(month)
  return Array.from({ length: count }, (_, index) => {
    const date = `${month}-${String(index + 1).padStart(2, "0")}`
    return { date, amount: totals[date] || 0 }
  })
}

/**
 * Monthly totals for the N months ending at `endKey`, ascending.
 * @param {Transaction[]} transactions
 * @param {{months?: number, endKey?: string}} [options]
 * @returns {Array<{key: string, income: number, expense: number, net: number}>}
 */
export function history(transactions, { months = 12, endKey = monthKey(todayLocal()) } = {}) {
  const buckets = new Map()
  for (const tx of transactions) {
    if (tx.type === "transfer") continue
    const key = monthKey(tx.date)
    if (!key) continue
    if (!buckets.has(key)) buckets.set(key, { key, income: 0, expense: 0, net: 0 })
    const bucket = buckets.get(key)
    if (tx.type === "income") bucket.income += tx.amount
    else bucket.expense += tx.amount
  }
  const result = []
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const key = shiftMonthKey(endKey, -offset)
    if (!key) continue
    const bucket = buckets.get(key) || { key, income: 0, expense: 0, net: 0 }
    result.push({ ...bucket, net: bucket.income - bucket.expense })
  }
  return result
}

/**
 * Savings rate as a percentage (negative when spending exceeds income).
 * @param {Totals} totals
 * @returns {number}
 */
export function savingsRate(totals) {
  if (!totals || totals.income <= 0) return 0
  return ((totals.income - totals.expense) / totals.income) * 100
}

/**
 * Average daily spend in minor units. Current month counts elapsed days;
 * past months count all days; ranges count their inclusive length.
 * @param {Transaction[]} transactions expense transactions only or all (filtered internally).
 * @param {Period} period
 * @param {string} [today=todayLocal()]
 * @returns {number} rounded minor units.
 */
export function averageDailySpend(transactions, period, today = todayLocal()) {
  const expenses = transactions.filter((tx) => tx.type === "expense" && matchesPeriod(tx, period))
  const total = expenses.reduce((sum, tx) => sum + tx.amount, 0)
  let days = 30
  if (period?.kind === "month") {
    if (period.key === monthKey(today)) {
      days = Math.max(1, Number(today.slice(8, 10)))
    } else {
      days = daysInMonthKey(period.key) || 30
    }
  } else if (period?.kind === "range") {
    days = Math.max(1, daysBetween(period.start, period.end) + 1)
  } else if (period?.kind === "months") {
    days = period.keys.reduce((sum, key) => sum + (daysInMonthKey(key) || 30), 0)
  } else if (period?.kind === "year") {
    days = 365
  }
  return Math.round(total / Math.max(1, days))
}


/**
 * Budget state for a category or total. Exactly 100% is "reached" (not
 * "over"); only strictly higher spend reports an overrun amount.
 * A null/zero limit means no limit (see README).
 * @param {number} spent minor units.
 * @param {number|null|undefined} limit minor units.
 * @returns {{state: "no-limit"|"under"|"warning"|"reached"|"over", ratio: number|null, remaining?: number, over?: number}}
 */
export function budgetStatus(spent, limit) {
  if (limit === null || limit === undefined || limit <= 0) {
    return { state: "no-limit", ratio: null }
  }
  const ratio = spent / limit
  if (spent > limit) return { state: "over", ratio, over: spent - limit }
  if (spent === limit) return { state: "reached", ratio: 1, remaining: 0 }
  if (ratio >= 0.8) return { state: "warning", ratio, remaining: limit - spent }
  return { state: "under", ratio, remaining: limit - spent }
}

/**
 * Highest-spending categories, descending.
 * @param {Record<string, number>} categoryTotals
 * @param {number} [count=5]
 * @returns {Array<{categoryId: string, amount: number, percent: number}>}
 */
export function topCategories(categoryTotals, count = 5) {
  const entries = Object.entries(categoryTotals)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0)
  return entries.slice(0, count).map(([categoryId, amount]) => ({
    categoryId,
    amount,
    percent: total ? (amount / total) * 100 : 0,
  }))
}

/**
 * Absolute and percentage change between two periods.
 * @param {Totals} current
 * @param {Totals} previous
 * @returns {Record<"income"|"expense"|"balance", {absolute: number, percent: number}>}
 */
export function compare(current, previous) {
  const empty = { income: 0, expense: 0, balance: 0 }
  const now = current || empty
  const before = previous || empty
  const delta = (key) => {
    const absolute = now[key] - before[key]
    const percent = before[key] !== 0 ? (absolute / Math.abs(before[key])) * 100 : absolute === 0 ? 0 : 100
    return { absolute, percent }
  }
  return { income: delta("income"), expense: delta("expense"), balance: delta("balance") }
}

/**
 * Linear projection of month-end spend from the current pace.
 * @param {number} spentToDate minor units.
 * @param {number} daysElapsed elapsed days (at least 1).
 * @param {number} totalDays days in the month.
 * @returns {number} rounded minor units.
 */
export function projectedMonthSpend(spentToDate, daysElapsed, totalDays) {
  const pace = spentToDate / Math.max(1, daysElapsed)
  return Math.round(pace * Math.max(1, totalDays))
}

/**
 * Balance per account: opening balance plus income, minus expense, plus or
 * minus linked transfer legs.
 * @param {Array<{id: string, openingBalance: number}>} accounts
 * @param {Transaction[]} transactions
 * @returns {Record<string, number>} minor units per account id.
 */
export function accountBalances(accounts, transactions) {
  const balances = {}
  for (const account of accounts) balances[account.id] = account.openingBalance || 0
  for (const tx of transactions) {
    if (!(tx.accountId in balances)) continue
    if (tx.type === "income") balances[tx.accountId] += tx.amount
    else if (tx.type === "expense") balances[tx.accountId] -= tx.amount
    else if (tx.type === "transfer") {
      balances[tx.accountId] += tx.transferDirection === "in" ? tx.amount : -tx.amount
    }
  }
  return balances
}

/**
 * Sum of account balances (net worth). Archived accounts are excluded by default.
 * @param {Array<{id: string, archived?: boolean}>} accounts
 * @param {Transaction[]} transactions
 * @param {{includeArchived?: boolean}} [options]
 * @returns {number} minor units.
 */
export function netWorth(accounts, transactions, { includeArchived = false } = {}) {
  const balances = accountBalances(accounts, transactions)
  return accounts
    .filter((account) => includeArchived || !account.archived)
    .reduce((sum, account) => sum + (balances[account.id] || 0), 0)
}

/**
 * Category breakdown with share and change versus the previous month.
 * @param {Transaction[]} transactions all transactions.
 * @param {string} month current month key.
 * @param {Array<{id: string, name?: string}>} categories
 * @returns {Array<{categoryId: string, amount: number, percent: number, previous: number, delta: number, deltaPercent: number}>}
 */
export function categoryBreakdown(transactions, month, categories) {
  const previousMonth = shiftMonthKey(month, -1)
  return categoryBreakdownForPeriod(
    transactions,
    { kind: "month", key: month },
    previousMonth ? { kind: "month", key: previousMonth } : null,
    categories
  )
}

/**
 * Category breakdown for any period, compared with a previous period.
 * Entries with no spend in the current period are omitted.
 * @param {Transaction[]} transactions all transactions.
 * @param {Period} currentPeriod
 * @param {Period} previousPeriod
 * @param {Array<{id: string}>} [categories]
 * @returns {Array<{categoryId: string, amount: number, percent: number, previous: number, delta: number, deltaPercent: number}>}
 */
export function categoryBreakdownForPeriod(transactions, currentPeriod, previousPeriod, categories) {
  const current = byCategory(filterByPeriod(transactions, currentPeriod))
  const previous = previousPeriod
    ? byCategory(filterByPeriod(transactions, previousPeriod))
    : {}
  const total = Object.values(current).reduce((sum, amount) => sum + amount, 0)
  const ids = new Set([...Object.keys(current), ...Object.keys(previous)])
  if (categories) for (const category of categories) ids.add(category.id)

  return [...ids]
    .map((categoryId) => {
      const amount = current[categoryId] || 0
      const before = previous[categoryId] || 0
      const delta = amount - before
      return {
        categoryId,
        amount,
        percent: total ? (amount / total) * 100 : 0,
        previous: before,
        delta,
        deltaPercent: before !== 0 ? (delta / Math.abs(before)) * 100 : amount ? 100 : 0,
      }
    })
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount)
}

/**
 * Largest absolute month-over-month category movement.
 * @param {ReturnType<typeof categoryBreakdown>} breakdown
 * @returns {(typeof breakdown)[number]|null}
 */
export function biggestCategoryChange(breakdown) {
  if (!breakdown?.length) return null
  return breakdown.reduce((best, entry) =>
    Math.abs(entry.delta) > Math.abs(best.delta) ? entry : best
  )
}

/**
 * The five largest single expense transactions in a period, descending.
 * @param {Transaction[]} transactions
 * @param {number} [count=5]
 * @returns {Transaction[]}
 */
export function topExpenses(transactions, count = 5) {
  return transactions
    .filter((tx) => tx.type === "expense")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, count)
}

/**
 * Cumulative net savings across monthly history rows.
 * @param {Array<{key: string, net?: number, income?: number, expense?: number}>} rows
 * @returns {Array<{key: string, value: number}>}
 */
export function cumulativeSavings(rows = []) {
  let running = 0
  return rows.map((row) => {
    running += row.net ?? (row.income || 0) - (row.expense || 0)
    return { key: row.key, value: running }
  })
}

/**
 * Monthly expense series for the top spending categories over a 12-month window.
 * @param {Transaction[]} transactions
 * @param {{months?: number, endKey?: string, categoryIds?: string[], count?: number}} [options]
 * @returns {Array<{categoryId: string, total: number, values: number[]}>}
 */
export function categoryEvolution(transactions, { months = 12, endKey = monthKey(todayLocal()), categoryIds, count = 6 } = {}) {
  const rows = history(transactions, { months, endKey })
  const keys = rows.map((row) => row.key)
  const indexByKey = new Map(keys.map((key, index) => [key, index]))
  const byCategory = new Map()
  for (const tx of transactions) {
    if (tx.type !== "expense") continue
    if (categoryIds && !categoryIds.includes(tx.categoryId)) continue
    const index = indexByKey.get(monthKey(tx.date))
    if (index === undefined) continue
    if (!byCategory.has(tx.categoryId)) byCategory.set(tx.categoryId, Array.from({ length: keys.length }, () => 0))
    byCategory.get(tx.categoryId)[index] += tx.amount
  }
  return [...byCategory.entries()]
    .map(([categoryId, values]) => ({ categoryId, values, total: values.reduce((sum, value) => sum + value, 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, count)
}
