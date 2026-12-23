/**
 * Money helpers. All monetary values are stored as integer minor units
 * (cents for 2-decimal currencies, whole units for 0-decimal currencies).
 * Nothing here touches the DOM or storage: it is safe to unit test.
 */

/** @typedef {number} Minor An integer amount in a currency's minor unit. */

const ZERO_DECIMAL_FALLBACK = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG",
  "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
])

const CURRENCY_RE = /^[A-Z]{3}$/
const DIGITS_CACHE = new Map()
const MONEY_FORMATTERS = new Map()

function numberFormatter(locale, currency) {
  const key = `${locale}:${currency}`
  if (MONEY_FORMATTERS.has(key)) return MONEY_FORMATTERS.get(key)
  try {
    const formatter = new Intl.NumberFormat(locale, { style: "currency", currency })
    MONEY_FORMATTERS.set(key, formatter)
    return formatter
  } catch {
    return null
  }
}

/**
 * Tell whether a string is a valid ISO 4217 alphabetic currency code.
 * @param {unknown} currency
 * @returns {boolean}
 */
export function isCurrencyCode(currency) {
  return typeof currency === "string" && CURRENCY_RE.test(currency)
}

/**
 * Number of decimal places used by a currency (0 or 2).
 * Uses Intl as the source of truth, with a deterministic fallback list.
 * @param {string} currency ISO 4217 code.
 * @returns {0|2}
 */
export function currencyDigits(currency) {
  if (ZERO_DECIMAL_FALLBACK.has(currency)) return 0
  if (!isCurrencyCode(currency)) return 2
  if (DIGITS_CACHE.has(currency)) return DIGITS_CACHE.get(currency)
  try {
    const formatter = numberFormatter("en", currency)
    if (!formatter) return 2
    const digits = formatter.resolvedOptions().maximumFractionDigits
    const value = digits === 0 ? 0 : 2
    DIGITS_CACHE.set(currency, value)
    return value
  } catch {
    return 2
  }
}

/**
 * Normalise a human money input ("1 234,50", "1234.5", "1.234,56")
 * into a canonical decimal string ("1234.50"). Accepts both comma and dot
 * as the decimal mark; spaces/nbsp/thin-spaces and apostrophes are treated
 * as thousands separators. Returns null when no digit is present.
 * @param {unknown} input
 * @returns {string|null}
 */
function canonicalDecimal(input) {
  let text = String(input).trim()
  const negative = /^-/.test(text)
  text = text.replace(/^[+-]/, "")
  text = text.replace(/[\s\u00a0\u202f\u2009'\u2019]/g, "")
  if (!/[0-9]/.test(text)) return null
  if (/[^0-9.,]/.test(text)) return null

  const lastDot = text.lastIndexOf(".")
  const lastComma = text.lastIndexOf(",")

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalIsDot = lastDot > lastComma
    const decimalMark = decimalIsDot ? "." : ","
    const thousandMark = decimalIsDot ? "," : "."
    text = text.split(thousandMark).join("").replace(decimalMark, ".")
  } else if (lastComma !== -1) {
    text = text.replace(/,/g, ".")
  } else if (lastDot !== -1) {
    const firstDot = text.indexOf(".")
    if (firstDot !== lastDot) text = text.slice(0, lastDot).split(".").join("") + text.slice(lastDot)
  }

  if (!/^[0-9]+(?:\.[0-9]*)?$/.test(text)) return null
  return (negative ? "-" : "") + text
}

/**
 * Convert a user amount (number or localised string) to integer minor units.
 * Rounding is done with string arithmetic so values such as 1.005 round to
 * 101 cents rather than 100. Returns NaN for unparseable input.
 * @param {number|string} input
 * @param {string} [currency="EUR"]
 * @returns {Minor|number} integer minor units, or NaN.
 */
export function toMinor(input, currency = "EUR") {
  const digits = currencyDigits(currency)
  let canonical

  if (typeof input === "number") {
    if (!Number.isFinite(input)) return NaN
    canonical = canonicalDecimal(input.toFixed(Math.max(digits + 4, 6)))
  } else if (typeof input === "string") {
    canonical = canonicalDecimal(input)
  } else {
    return NaN
  }

  if (canonical === null) return NaN

  const negative = canonical.startsWith("-")
  const unsigned = negative ? canonical.slice(1) : canonical
  const [integerPart = "0", fractionPart = ""] = unsigned.split(".")
  const integer = integerPart.replace(/^0+(?=\d)/, "") || "0"
  const fraction = (fractionPart + "0".repeat(digits)).slice(0, digits)
  const nextDigit = fractionPart[digits] || "0"

  let minor = BigInt(integer + fraction)
  if (nextDigit >= "5") minor += 1n
  if (negative && minor !== 0n) minor = -minor

  const result = Number(minor)
  return Number.isSafeInteger(result) ? result : NaN
}

/**
 * Convert integer minor units to a major-unit Number for display.
 * @param {Minor} minor
 * @param {string} [currency="EUR"]
 * @returns {number}
 */
export function fromMinor(minor, currency = "EUR") {
  if (!Number.isFinite(minor)) return NaN
  return minor / 10 ** currencyDigits(currency)
}

/**
 * Format integer minor units as a localised currency string.
 * @param {Minor} minor
 * @param {string} [currency="EUR"]
 * @param {string} [locale="fr-FR"]
 * @returns {string}
 */
export function formatMoney(minor, currency = "EUR", locale = "fr-FR") {
  if (!Number.isFinite(minor)) return ""
  const formatter = numberFormatter(locale, currency)
  if (!formatter) return `${fromMinor(minor, currency)} ${currency}`
  try {
    const digits = formatter.resolvedOptions().maximumFractionDigits === 0 ? 0 : 2
    return formatter.format(minor / 10 ** digits)
  } catch {
    return `${fromMinor(minor, currency)} ${currency}`
  }
}

/**
 * Split a formatted amount into parts so the decimal fraction can be
 * visually de-emphasised in the UI while keeping tabular numerals.
 * @param {Minor} minor
 * @param {string} [currency="EUR"]
 * @param {string} [locale="fr-FR"]
 * @returns {{negative: boolean, integer: string, fraction: string, currency: string, decimal: string}}
 */
export function formatMoneyParts(minor, currency = "EUR", locale = "fr-FR") {
  const empty = { negative: false, integer: "", fraction: "", currency, decimal: "" }
  if (!Number.isFinite(minor)) return empty
  const formatter = numberFormatter(locale, currency)
  if (!formatter) return { ...empty, integer: String(Math.abs(fromMinor(minor, currency))) }
  try {
    const digits = formatter.resolvedOptions().maximumFractionDigits === 0 ? 0 : 2
    const parts = formatter.formatToParts(Math.abs(minor) / 10 ** digits)
    const result = { ...empty, negative: minor < 0 }
    for (const part of parts) {
      if (part.type === "integer" || part.type === "group") result.integer += part.value
      else if (part.type === "fraction") result.fraction += part.value
      else if (part.type === "decimal") result.decimal += part.value
      else if (part.type === "currency") result.currency = part.value
      else if (part.type === "minusSign") result.negative = true
    }
    return result
  } catch {
    return { ...empty, integer: String(Math.abs(fromMinor(minor, currency))) }
  }
}

/**
 * Format a signed amount with exactly one sign. Expenses are negative, income
 * is positive, transfers follow their direction.
 * @param {Minor} minor magnitude or signed minor units.
 * @param {"expense"|"income"|"transfer"} [type="expense"]
 * @param {string} [currency="EUR"]
 * @param {string} [locale="fr-FR"]
 * @param {"in"|"out"} [direction="out"]
 * @returns {string}
 */
export function formatSigned(minor, type = "expense", currency = "EUR", locale = "fr-FR", direction = "out") {
  if (!Number.isFinite(minor)) return ""
  const formatted = formatMoney(Math.abs(minor), currency, locale)
  if (type === "expense") return `−${formatted}`
  if (type === "income") return `+${formatted}`
  if (type === "transfer") return direction === "in" ? `+${formatted}` : `−${formatted}`
  return formatted
}

/**
 * Format a plain number with the locale's grouping (used for percentages etc.).
 * @param {number} value
 * @param {string} [locale="fr-FR"]
 * @param {number} [maximumFractionDigits=1]
 * @returns {string}
 */
const NUMBER_FORMATTERS = new Map()

export function formatNumber(value, locale = "fr-FR", maximumFractionDigits = 1) {
  if (!Number.isFinite(value)) return ""
  const key = `${locale}:${maximumFractionDigits}`
  let formatter = NUMBER_FORMATTERS.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits })
    NUMBER_FORMATTERS.set(key, formatter)
  }
  return formatter.format(value)
}
