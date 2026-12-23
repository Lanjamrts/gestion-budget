/**
 * "Safe to spend today" — a conservative daily allowance in integer minor units.
 *
 * Formula:
 *   resources = expected income this month
 *             - spent so far
 *             - recurring bills still due this month
 *             - budgeted savings for this month
 *   allowance = min(resources, remaining budget envelope)   [if a total budget exists]
 *   safeToSpend = max(0, floor(allowance / remaining days))
 *
 * Expected income includes income already received plus recurring income still
 * due. Recurring rules are projected from their start date, and occurrences
 * already present as transactions are never counted twice.
 */
import { daysInMonthKey, monthRange, toISODate, parseISODate } from "./dates.js"

/**
 * Dates a recurring rule schedules inside one month, excluding occurrences
 * already materialised as transactions.
 * @param {object} rule
 * @param {string} month `YYYY-MM`
 * @param {Set<string>} generatedKeys `recurringId:date`
 * @returns {string[]}
 */
export function scheduledDatesInMonth(rule, month, generatedKeys = new Set()) {
  const range = monthRange(month)
  const start = parseISODate(rule?.startDate)
  if (!range || !start) return []
  const daysInMonth = daysInMonthKey(month)
  const dates = []

  if (rule.frequency === "monthly") {
    const day = Math.min(start.getDate(), daysInMonth)
    const date = `${month}-${String(day).padStart(2, "0")}`
    if (date >= range.start && date <= range.end && start <= parseISODate(date)) dates.push(date)
  } else if (rule.frequency === "yearly") {
    if (start.getMonth() + 1 === Number(month.slice(5, 7))) {
      const day = Math.min(start.getDate(), daysInMonth)
      const date = `${month}-${String(day).padStart(2, "0")}`
      if (date >= range.start && date <= range.end && start <= parseISODate(date)) dates.push(date)
    }
  } else if (rule.frequency === "weekly") {
    for (let index = 0; index < 500; index += 1) {
      const candidate = new Date(start)
      candidate.setDate(start.getDate() + index * 7)
      if (candidate > parseISODate(range.end)) break
      const date = toISODate(candidate)
      if (date && date >= range.start) dates.push(date)
    }
  }
  return dates.filter((date) => !generatedKeys.has(`${rule.id}:${date}`))
}

/**
 * Compute the safe daily allowance for a month, optionally as of a scrubbed day.
 * @param {object} options
 * @param {Array<object>} options.transactions
 * @param {object} options.budgets
 * @param {Array<object>} [options.recurring=[]]
 * @param {Array<object>} [options.accounts=[]]
 * @param {string} options.month `YYYY-MM`
 * @param {number} [options.asOfDay] 1-based day, defaults to the last day in range
 * @returns {{daily: number, left: number, incomeExpected: number, spent: number, remainingBills: number, budgetedSavings: number, budgetHeadroom: number|null, remainingDays: number, day: number, daysInMonth: number}}
 */
export function safeToSpend({
  transactions = [],
  budgets = {},
  recurring = [],
  accounts = [],
  month,
  asOfDay,
}) {
  const daysInMonth = daysInMonthKey(month) || 30
  const range = monthRange(month)
  if (!range) {
    return {
      daily: 0, left: 0, incomeExpected: 0, spent: 0, remainingBills: 0,
      budgetedSavings: 0, budgetHeadroom: null, remainingDays: daysInMonth,
      day: 1, daysInMonth,
    }
  }
  const day = Math.min(Math.max(1, Math.trunc(asOfDay || daysInMonth)), daysInMonth)
  const asOfDate = `${month}-${String(day).padStart(2, "0")}`
  const monthTx = transactions.filter((tx) => tx.date >= range.start && tx.date <= range.end)
  const generatedKeys = new Set(
    monthTx.filter((tx) => tx.recurringId).map((tx) => `${tx.recurringId}:${tx.date}`)
  )
  const savingsAccountIds = new Set(
    accounts.filter((account) => account.type === "savings").map((account) => account.id)
  )

  let incomeReceived = 0
  let spent = 0
  for (const tx of monthTx) {
    if (tx.date > asOfDate) continue
    if (tx.type === "income") incomeReceived += tx.amount
    else if (tx.type === "expense") spent += tx.amount
  }

  let upcomingIncome = 0
  let remainingBills = 0
  let budgetedSavings = 0
  for (const rule of recurring) {
    const dates = scheduledDatesInMonth(rule, month, generatedKeys)
    if (rule.type === "income") {
      for (const date of dates) if (date > asOfDate) upcomingIncome += rule.amount
    } else if (rule.type === "transfer" && rule.toAccountId && savingsAccountIds.has(rule.toAccountId)) {
      budgetedSavings += dates.length * rule.amount
    } else if (rule.type === "expense") {
      for (const date of dates) if (date > asOfDate) remainingBills += rule.amount
    }
  }

  for (const tx of monthTx) {
    if (tx.type !== "transfer" || tx.transferDirection !== "out") continue
    const target = transactions.find(
      (other) => other.transferId === tx.transferId && other.transferDirection === "in"
    )
    if (target && savingsAccountIds.has(target.accountId)) budgetedSavings += tx.amount
  }

  const totalBudget = budgets?.total?.byMonth?.[month] ?? budgets?.total?.default ?? null
  const budgetHeadroom = typeof totalBudget === "number" && totalBudget > 0
    ? Math.max(0, totalBudget - spent)
    : null
  const resources = incomeReceived + upcomingIncome - spent - remainingBills - budgetedSavings
  const allowance = budgetHeadroom === null ? resources : Math.min(resources, budgetHeadroom)
  const remainingDays = daysInMonth - day + 1
  const left = Math.max(0, allowance)
  const daily = Math.max(0, Math.floor(left / Math.max(1, remainingDays)))

  return {
    daily,
    left,
    incomeExpected: incomeReceived + upcomingIncome,
    spent,
    remainingBills,
    budgetedSavings,
    budgetHeadroom,
    remainingDays,
    day,
    daysInMonth,
  }
}
