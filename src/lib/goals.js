/** Savings-goal projections, derived from contribution history. */
import { parseISODate, toISODate, addMonths, monthKey } from "./dates.js"

/**
 * Average monthly contribution in minor units from the contribution history.
 * @param {import("./schema.js").Goal} goal
 * @returns {number}
 */
export function averageMonthlyContribution(goal) {
  if (!goal?.contributions?.length) return 0
  const entries = goal.contributions
    .filter((entry) => entry.amount > 0)
    .map((entry) => ({ amount: entry.amount, date: parseISODate(entry.date) }))
    .filter((entry) => entry.date)
  if (!entries.length) return 0
  const dates = entries.map((entry) => entry.date).sort((a, b) => a - b)
  const first = monthKey(dates[0])
  const last = monthKey(dates[dates.length - 1])
  const [fy, fm] = first.split("-").map(Number)
  const [ly, lm] = last.split("-").map(Number)
  const months = Math.max(1, (ly - fy) * 12 + (lm - fm) + 1)
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0)
  return Math.round(total / months)
}

/**
 * Estimated completion ISO date, or null when there is not enough pace.
 * @param {import("./schema.js").Goal} goal
 * @param {Date} [now=new Date()]
 * @returns {string|null}
 */
export function estimatedCompletionDate(goal, now = new Date()) {
  if (!goal || goal.saved >= goal.target) return null
  const pace = averageMonthlyContribution(goal)
  if (pace <= 0) return null
  const remaining = goal.target - goal.saved
  const months = Math.ceil(remaining / pace)
  const anchor = goal.contributions
    .filter((entry) => entry.amount > 0)
    .map((entry) => parseISODate(entry.date))
    .filter(Boolean)
    .sort((a, b) => a - b)
    .pop() || now
  const date = addMonths(anchor, months)
  return date ? toISODate(date) : null
}
