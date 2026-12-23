/**
 * Deterministic, data-driven sentences for "This month in words".
 * No network, no AI API: template engine with FR/EN copy, plural/sign handling
 * and graceful fallbacks when the period has little data.
 */
import { byCategory, summarize } from "./stats.js"
import { shiftMonthKey, formatMonthLabel, daysInMonthKey } from "./dates.js"
import { intlLocale, money, number, t } from "./i18n.js"

/**
 * Apply French typographic spacing around high punctuation and guillemets.
 * @param {string} text
 * @param {"fr"|"en"} locale
 * @returns {string}
 */
export function typography(text, locale = "fr") {
  if (locale !== "fr") return text
  return text
    .replace(/[ \u00a0]+([;:!?])/g, "\u202f$1")
    .replace(/«\s*/g, "«\u202f")
    .replace(/\s*»/g, "\u202f»")
}

/**
 * Split a translated sentence into plain and emphasised segments.
 * @param {string} sentence
 * @param {string[]} needles values to highlight (amounts, rates, labels)
 * @returns {Array<{text: string, emphasis?: "amount"|"label"}>}
 */
function highlight(sentence, needles = []) {
  const unique = [...new Set(needles.filter(Boolean))].sort((a, b) => b.length - a.length)
  if (!unique.length) return [{ text: sentence }]
  const pattern = new RegExp(unique.map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g")
  const segments = []
  let cursor = 0
  for (const match of sentence.matchAll(pattern)) {
    if (match.index > cursor) segments.push({ text: sentence.slice(cursor, match.index) })
    segments.push({ text: match[0], emphasis: "amount" })
    cursor = match.index + match[0].length
  }
  if (cursor < sentence.length) segments.push({ text: sentence.slice(cursor) })
  return segments
}

/**
 * Build 2–3 insight sentences for a month and locale.
 * @param {object} options
 * @param {Array<object>} options.transactions
 * @param {Array<object>} [options.categories=[]]
 * @param {string} options.month `YYYY-MM`
 * @param {string} [options.currency="EUR"]
 * @param {"fr"|"en"} [options.locale="fr"]
 * @returns {Array<{segments: Array<{text: string, emphasis?: string}>}>}
 */
export function monthInsights({ transactions, categories = [], month, currency = "EUR", locale = "fr" }) {
  const current = transactions.filter((tx) => tx.date.startsWith(month))
  const previousKey = shiftMonthKey(month, -1) || month
  const previous = transactions.filter((tx) => tx.date.startsWith(previousKey))
  const currentTotals = summarize(current)
  const previousTotals = summarize(previous)

  if (current.length < 2 || currentTotals.expense === 0) {
    return [{ segments: [{ text: t("insight.sparse", {}, locale) }] }]
  }

  const sentences = []
  const pct = previousTotals.expense > 0
    ? Math.round(((currentTotals.expense - previousTotals.expense) / previousTotals.expense) * 100)
    : null
  const amountDelta = money(Math.abs(currentTotals.expense - previousTotals.expense), currency, locale)

  if (pct !== null && Math.abs(pct) >= 3) {
    const sentence = typography(t(
      pct < 0 ? "insight.spentLess" : "insight.spentMore",
      {
        percent: `${number(Math.abs(pct), 0, locale)}${locale === "fr" ? "\u202f%" : "%"}`,
        month: formatMonthLabel(previousKey, intlLocale(locale)),
        amount: amountDelta,
      },
      locale
    ), locale)
    sentences.push({ segments: highlight(sentence, [amountDelta, number(Math.abs(pct), 0, locale)]) })
  } else {
    const amount = money(currentTotals.expense, currency, locale)
    sentences.push({ segments: highlight(t("insight.flat", { amount }, locale), [amount]) })
  }

  const currentByCat = byCategory(current, "expense")
  const previousByCat = byCategory(previous, "expense")
  const deltas = Object.keys({ ...currentByCat, ...previousByCat })
    .map((id) => ({ id, delta: (currentByCat[id] || 0) - (previousByCat[id] || 0) }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  const driver = previousTotals.expense > 0 && deltas.find((entry) => Math.abs(entry.delta) >= 1000)
  if (driver) {
    const category = categories.find((item) => item.id === driver.id)
    const label = category ? (t(category.nameKey || category.name, {}, locale) || category.name) : driver.id
    const driverAmount = money(Math.abs(driver.delta), currency, locale)
    const sentence = typography(t(driver.delta < 0 ? "insight.driverDown" : "insight.driverUp", {
      category: label, amount: driverAmount,
    }, locale), locale)
    sentences.push({ segments: highlight(sentence, [driverAmount, label]) })
  }

  if (sentences.length < 3) {
    const rate = currentTotals.income > 0
      ? Math.round(((currentTotals.income - currentTotals.expense) / currentTotals.income) * 100)
      : null
    const daysLeft = Math.max(1, daysInMonthKey(month) - new Date().getDate() + 1)
    if (rate !== null) {
      const rateText = `${number(rate, 0, locale)}${locale === "fr" ? "\u202f%" : "%"}`
      const sentence = typography(t("insight.savings", { rate: rateText, days: daysLeft, count: daysLeft }, locale), locale)
      sentences.push({ segments: highlight(sentence, [rateText]) })
    } else {
      const amount = money(currentTotals.expense, currency, locale)
      sentences.push({ segments: highlight(t("insight.flat", { amount }, locale), [amount]) })
    }
  }

  return sentences.slice(0, 3)
}
