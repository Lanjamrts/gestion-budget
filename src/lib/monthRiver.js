/**
 * Month-river series: cumulative income, cumulative spending and the linear
 * budget pace line, one point per day of the selected month.
 */
import { daysInMonthKey, monthRange, parseISODate } from "./dates.js"

/**
 * @param {object} options
 * @param {Array<object>} options.transactions
 * @param {{total: {default: number|null, byMonth: Record<string, number|null>}, defaults: Record<string, number|null>}} options.budgets
 * @param {string} options.month `YYYY-MM`
 * @param {number} [options.asOfDay] last day included (for scrubbing)
 * @returns {{days: Array<object>, totalBudget: number|null, max: number, asOfDay: number, daysInMonth: number}}
 */
export function monthRiver({ transactions, budgets, month, asOfDay }) {
  const daysInMonth = daysInMonthKey(month) || 30
  const range = monthRange(month)
  if (!range) return { days: [], totalBudget: null, max: 0, asOfDay: 1, daysInMonth }

  const daily = Array.from({ length: daysInMonth }, (_, index) => ({
    day: index + 1,
    date: `${month}-${String(index + 1).padStart(2, "0")}`,
    income: 0,
    expense: 0,
  }))
  const byDay = new Map(daily.map((entry) => [entry.date, entry]))

  for (const tx of transactions) {
    if (tx.type === "transfer" || !tx.date || tx.date < range.start || tx.date > range.end) continue
    const entry = byDay.get(tx.date)
    if (!entry) continue
    if (tx.type === "income") entry.income += tx.amount
    else if (tx.type === "expense") entry.expense += tx.amount
  }

  const monthBudgets = budgets?.byMonth?.[month] || {}
  const totalBudget = budgets?.total?.byMonth?.[month]
    ?? budgets?.total?.default
    ?? (Object.values({ ...budgets?.defaults, ...monthBudgets }).some((value) => typeof value === "number" && value > 0)
      ? Object.values({ ...budgets?.defaults, ...monthBudgets }).reduce((sum, value) => sum + (typeof value === "number" ? value : 0), 0)
      : null)

  let cumIncome = 0
  let cumExpense = 0
  let max = 0
  const limit = Math.min(Math.max(1, asOfDay || daysInMonth), daysInMonth)
  const days = daily.slice(0, limit).map((entry, index) => {
    cumIncome += entry.income
    cumExpense += entry.expense
    const pace = totalBudget ? Math.round((totalBudget * (index + 1)) / daysInMonth) : 0
    max = Math.max(max, cumIncome, cumExpense, pace)
    return { ...entry, cumIncome, cumExpense, pace }
  })

  return { days, totalBudget, max, asOfDay: limit, daysInMonth }
}

/**
 * Position of a day in the month river as a fraction in [0, 1].
 * @param {number} day
 * @param {number} daysInMonth
 * @returns {number}
 */
export function dayFraction(day, daysInMonth) {
  if (!daysInMonth) return 0
  return Math.min(1, Math.max(0, (day - 1) / Math.max(1, daysInMonth - 1)))
}

/**
 * Day nearest to a pointer position inside a chart.
 * @param {number} fraction pointer fraction in [0, 1]
 * @param {number} daysInMonth
 * @returns {number} 1-based day
 */
export function fractionToDay(fraction, daysInMonth) {
  return Math.round(Math.min(1, Math.max(0, fraction)) * Math.max(1, daysInMonth - 1)) + 1
}

/**
 * Human label for a day in the river (used by scrubber tooltips).
 * @param {string} date ISO date
 * @param {string} locale
 * @returns {string}
 */
export function riverDayLabel(date, locale = "fr-FR") {
  const parsed = parseISODate(date)
  if (!parsed) return ""
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(parsed)
}
