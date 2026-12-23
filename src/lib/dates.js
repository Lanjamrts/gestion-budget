/**
 * Date helpers. Dates are persisted as plain `YYYY-MM-DD` strings and every
 * calculation happens in LOCAL time. `new Date("YYYY-MM-DD")` is never used.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/
const DATE_FORMATTERS = new Map()

function dateFormatter(locale, options) {
  const key = `${locale}:${JSON.stringify(options)}`
  let formatter = DATE_FORMATTERS.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    DATE_FORMATTERS.set(key, formatter)
  }
  return formatter
}

/** @typedef {string} ISODate `YYYY-MM-DD` in local time. */
/** @typedef {string} MonthKey `YYYY-MM`. */

/**
 * Zero-pad a number to at least two digits.
 * @param {number} value
 * @returns {string}
 */
function pad2(value) {
  return String(value).padStart(2, "0")
}

/**
 * Whether a Date holds a real date (rejects Invalid Date).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime())
}

/**
 * Parse an ISO date into a Date at local midnight. Accepts a Date (copied),
 * a `YYYY-MM-DD` string or a `YYYY-MM` key (first day). Returns null when
 * the value is malformed or impossible (e.g. 2026-02-30).
 * @param {Date|string} value
 * @returns {Date|null}
 */
export function parseISODate(value) {
  if (isValidDate(value)) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate())
  }
  if (typeof value !== "string") return null

  const match = ISO_DATE_RE.exec(value)
  if (!match) {
    const monthOnly = ISO_MONTH_RE.exec(value)
    if (!monthOnly) return null
    return parseISODate(`${monthOnly[1]}-${monthOnly[2]}-01`)
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(0, 0, 0, 0)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

/**
 * Whether a string is a real `YYYY-MM-DD` date.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidISODate(value) {
  return typeof value === "string" && ISO_DATE_RE.test(value) && parseISODate(value) !== null
}

/**
 * Convert a Date to a local `YYYY-MM-DD` string.
 * @param {Date} date
 * @returns {ISODate|null}
 */
export function toISODate(date) {
  if (!isValidDate(date)) return null
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * Today's date in local time, as `YYYY-MM-DD`.
 * @param {Date} [now=new Date()]
 * @returns {ISODate}
 */
export function todayLocal(now = new Date()) {
  return toISODate(now)
}

/**
 * Extract the `YYYY-MM` month key from a Date, ISO date or month key.
 * @param {Date|string} value
 * @returns {MonthKey|null}
 */
export function monthKey(value) {
  const date = parseISODate(value)
  if (!date) return null
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

/**
 * Parse a `YYYY-MM` key.
 * @param {string} value
 * @returns {{year: number, month: number}|null} month is 1-based.
 */
export function parseMonthKey(value) {
  if (typeof value !== "string") return null
  const match = ISO_MONTH_RE.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

/**
 * Whether a string is a valid `YYYY-MM` key.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidMonthKey(value) {
  return typeof value === "string" && parseMonthKey(value) !== null
}

/**
 * Shift a date by a number of months, clamping the day to the target month
 * (31 January + 1 month = 28/29 February, never 3 March).
 * @param {Date|string} value
 * @param {number} count may be negative.
 * @returns {Date|null}
 */
export function addMonths(value, count) {
  const date = parseISODate(value)
  if (!date || !Number.isFinite(count)) return null
  const total = date.getFullYear() * 12 + date.getMonth() + Math.trunc(count)
  const year = Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12
  const day = Math.min(date.getDate(), daysInMonth(year, month + 1))
  const result = new Date(0)
  result.setFullYear(year, month, day)
  result.setHours(0, 0, 0, 0)
  return result
}

/**
 * Shift a `YYYY-MM` key by a number of months.
 * @param {MonthKey} key
 * @param {number} count
 * @returns {MonthKey|null}
 */
export function shiftMonthKey(key, count) {
  const date = addMonths(key, count)
  return date ? monthKey(date) : null
}

/**
 * First instant of a month, in local time.
 * @param {Date|string} value
 * @returns {Date|null}
 */
export function startOfMonth(value) {
  const date = parseISODate(value)
  if (!date) return null
  const result = new Date(0)
  result.setFullYear(date.getFullYear(), date.getMonth(), 1)
  result.setHours(0, 0, 0, 0)
  return result
}

/**
 * Last instant of a month, in local time (23:59:59.999).
 * @param {Date|string} value
 * @returns {Date|null}
 */
export function endOfMonth(value) {
  const date = parseISODate(value)
  if (!date) return null
  const result = new Date(0)
  result.setFullYear(date.getFullYear(), date.getMonth() + 1, 0)
  result.setHours(23, 59, 59, 999)
  return result
}

/**
 * Inclusive `[start, end]` ISO date bounds for a month key.
 * @param {MonthKey} key
 * @returns {{start: ISODate, end: ISODate}|null}
 */
export function monthRange(key) {
  if (!isValidMonthKey(key)) return null
  const start = startOfMonth(key)
  const end = endOfMonth(key)
  return { start: toISODate(start), end: toISODate(end) }
}

/**
 * Whether a year is a leap year.
 * @param {number} year
 * @returns {boolean}
 */
export function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

/**
 * Number of days in a month (month is 1-based).
 * @param {number} year
 * @param {number} month
 * @returns {number}
 */
export function daysInMonth(year, month) {
  if (month < 1 || month > 12) return 0
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

/**
 * Number of days in the month described by a month key.
 * @param {MonthKey} key
 * @returns {number}
 */
export function daysInMonthKey(key) {
  const parsed = parseMonthKey(key)
  return parsed ? daysInMonth(parsed.year, parsed.month) : 0
}

/**
 * Month calendar slots (leading nulls for alignment, then ISO dates).
 * The first slot is the column for `firstDayOfWeek` (0=Sunday…6=Saturday).
 * @param {string} month `YYYY-MM`
 * @param {number} [firstDayOfWeek=1]
 * @returns {(string|null)[]}
 */
export function monthCalendarDays(month, firstDayOfWeek = 1) {
  const parsed = parseMonthKey(month)
  if (!parsed || !Number.isInteger(firstDayOfWeek) || firstDayOfWeek < 0 || firstDayOfWeek > 6) return []
  const first = new Date(parsed.year, parsed.month - 1, 1).getDay()
  const leading = (first - firstDayOfWeek + 7) % 7
  const total = daysInMonth(parsed.year, parsed.month)
  return Array.from({ length: leading + total }, (_, index) => {
    if (index < leading) return null
    const day = index - leading + 1
    return `${month}-${pad2(day)}`
  })
}

/**
 * Human label for a month key, e.g. "mai 2026".
 * @param {MonthKey} key
 * @param {string} [locale="fr-FR"]
 * @returns {string}
 */
export function formatMonthLabel(key, locale = "fr-FR") {
  const date = parseISODate(key)
  if (!date) return ""
  return dateFormatter(locale, { month: "long", year: "numeric" }).format(date)
}

/**
 * Short human label for a month key, e.g. "mai 26".
 * @param {MonthKey} key
 * @param {string} [locale="fr-FR"]
 * @returns {string}
 */
export function formatShortMonthLabel(key, locale = "fr-FR") {
  const date = parseISODate(key)
  if (!date) return ""
  return dateFormatter(locale, { month: "short", year: "2-digit" }).format(date)
}

/**
 * Format an ISO date with Intl, always in local time.
 * @param {string} value
 * @param {string} [locale="fr-FR"]
 * @param {Intl.DateTimeFormatOptions} [options]
 * @returns {string}
 */
export function formatDate(
  value,
  locale = "fr-FR",
  options = { day: "numeric", month: "short", year: "numeric" }
) {
  const date = parseISODate(value)
  if (!date) return ""
  return dateFormatter(locale, options).format(date)
}

/**
 * Whether an ISO date equals today's local date.
 * @param {string} value
 * @param {Date} [now=new Date()]
 * @returns {boolean}
 */
export function isToday(value, now = new Date()) {
  return value === todayLocal(now)
}

/**
 * Whether an ISO date equals yesterday's local date.
 * @param {string} value
 * @param {Date} [now=new Date()]
 * @returns {boolean}
 */
export function isYesterday(value, now = new Date()) {
  const yesterday = addMonths(now, 0)
  if (!yesterday) return false
  yesterday.setDate(yesterday.getDate() - 1)
  return value === toISODate(yesterday)
}

/**
 * Start of the week containing a date, using 0=Sunday … 6=Monday.
 * @param {Date|string} value
 * @param {number} [firstDayOfWeek=1]
 * @returns {Date|null}
 */
export function startOfWeek(value, firstDayOfWeek = 1) {
  const date = parseISODate(value)
  if (!date) return null
  const shift = (date.getDay() - firstDayOfWeek + 7) % 7
  const result = new Date(date)
  result.setDate(result.getDate() - shift)
  return result
}

/**
 * Number of calendar days between two ISO dates (end minus start).
 * @param {string} start
 * @param {string} end
 * @returns {number}
 */
export function daysBetween(start, end) {
  const a = parseISODate(start)
  const b = parseISODate(end)
  if (!a || !b) return 0
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}
