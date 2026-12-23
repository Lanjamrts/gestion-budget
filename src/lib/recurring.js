/**
 * Recurring-rule occurrence calculation. Pure and local-time safe.
 */
import { parseISODate, toISODate, addMonths, isValidISODate } from "./dates.js"

/**
 * Occurrence number `index` from a rule's start date. Monthly/yearly are
 * anchored on the original start date so the 31st stays the 31st where possible.
 * @param {Date} start
 * @param {"weekly"|"monthly"|"yearly"} frequency
 * @param {number} index zero-based.
 * @returns {Date}
 */
function occurrenceAt(start, frequency, index) {
  if (frequency === "weekly") {
    const date = new Date(start)
    date.setDate(date.getDate() + index * 7)
    return date
  }
  if (frequency === "yearly") {
    const date = addMonths(start, index * 12)
    return date || new Date(start)
  }
  return addMonths(start, index) || new Date(start)
}

/**
 * Generate every missed occurrence up to `throughDate`, starting just after
 * `lastGeneratedDate` (or at `startDate`). Idempotent by construction.
 * @param {import("./schema.js").RecurringRule} rule
 * @param {string} throughDate ISO date, usually today.
 * @returns {string[]} ISO dates.
 */
export function generateOccurrences(rule, throughDate) {
  if (!rule || !isValidISODate(rule.startDate) || !isValidISODate(throughDate)) return []
  const start = parseISODate(rule.startDate)
  const end = parseISODate(throughDate)
  if (!start || !end || end < start) return []

  const min = rule.lastGeneratedDate && isValidISODate(rule.lastGeneratedDate)
    ? parseISODate(rule.lastGeneratedDate)
    : null
  const limit = rule.endDate && isValidISODate(rule.endDate) ? parseISODate(rule.endDate) : null
  const stop = limit && limit < end ? limit : end
  const dates = []

  for (let index = 0; index < 4000; index += 1) {
    const occurrence = occurrenceAt(start, rule.frequency, index)
    if (occurrence > stop) break
    if (occurrence < start) continue
    if (min && occurrence <= min) continue
    const key = toISODate(occurrence)
    if (key && !dates.includes(key)) dates.push(key)
  }
  return dates
}

/**
 * Dates for a rule in the `(fromDate, fromDate + days]` window.
 * @param {import("./schema.js").RecurringRule} rule
 * @param {string} fromDate
 * @param {number} [days=30]
 * @returns {string[]}
 */
export function upcomingOccurrences(rule, fromDate, days = 30) {
  if (!rule || !isValidISODate(fromDate)) return []
  const from = parseISODate(fromDate)
  if (!from) return []
  const windowEnd = new Date(from)
  windowEnd.setDate(windowEnd.getDate() + days)
  const through = toISODate(windowEnd)
  if (!through) return []
  const start = isValidISODate(rule.startDate) ? rule.startDate : fromDate
  return generateOccurrences({ ...rule, startDate: start, lastGeneratedDate: fromDate }, through)
    .filter((date) => date > fromDate)
}
