/** Natural-language quick-add parser: "café 4,50 hier" → transaction draft. */
import { todayLocal } from "./dates.js"
import { currencyDigits } from "./money.js"

const AMOUNT_RE = /^([+-])?(?:(\d[\d.,]*\d|\d)(?:€|eur|euros?|\$|£|chf|cad|usd)?|(?:€|\$|£)\s*(\d[\d.,]*\d|\d))$/i
const CURRENCY_RE = /^(?:€|eur|euros?|\$|£|chf|cad|usd)$/i
const EXPLICIT_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const SHORT_DATE_RE = /^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/
const DAY_ONLY_RE = /^(?:le|on|the)$/i

export const INCOME_WORDS = [
  "salaire", "salary", "revenu", "income", "prime", "bonus", "remboursement", "refund",
  "freelance", "vente", "sale", "dividende", "dividend", "gift", "cadeau", "cadeaux", "don",
  "recu", "received",
]

export const CATEGORY_ALIASES = {
  housing: ["loyer", "rent", "maison", "house", "logement", "appartement"],
  groceries: ["courses", "grocery", "groceries", "supermarche", "marche", "alimentation", "food", "boulangerie", "epicerie", "carrefour", "monoprix", "lidl", "franprix"],
  transport: ["essence", "fuel", "gas", "train", "metro", "bus", "taxi", "transport", "carburant", "peage", "parking", "uber", "sncf", "velo"],
  health: ["pharmacie", "pharmacy", "medecin", "doctor", "sante", "hopital", "docteur"],
  leisure: ["cafe", "cafes", "coffee", "resto", "restaurant", "restaurants", "cinema", "loisirs", "loisir", "bar", "concert", "musee", "sortie", "dejeuner", "diner", "brunch"],
  shopping: ["vetements", "clothes", "shopping", "achat", "achats", "amazon", "laptop", "ordinateur", "vetement"],
  bills: ["facture", "factures", "electricite", "electricity", "internet", "eau", "bill", "bills", "edf", "gaz"],
  education: ["livre", "livres", "book", "cours", "ecole", "education", "formation"],
  subscriptions: ["abonnement", "abonnements", "subscription", "spotify", "netflix", "streaming", "orange", "freebox"],
  other: ["autre", "divers", "misc"],
  salary: ["salaire", "salary", "paie", "paye"],
  freelance: ["freelance", "mission"],
  gifts: ["cadeau", "cadeaux", "gift", "gifts", "don"],
  investments: ["investissement", "investissements", "placement", "investment", "bourse", "action"],
  "other-income": ["remboursement", "refund", "prime", "bonus", "vente", "sale"],
}

const ACCOUNT_GROUPS = {
  checking: ["courant", "checking", "cb", "carte", "card", "banque", "bank"],
  savings: ["livret", "epargne", "savings", "pea"],
  cash: ["especes", "cash", "liquide", "wallet", "portefeuille"],
}

const TODAY_WORDS = ["aujourdhui", "today", "cejour"]
const YESTERDAY_WORDS = ["hier", "yesterday"]
const DAY_BEFORE_WORDS = ["avant-hier", "avantdernier"]
const TOMORROW_WORDS = ["demain", "tomorrow"]

const WEEKDAYS = {
  dimanche: 0, sunday: 0, dim: 0, sun: 0,
  lundi: 1, monday: 1, lun: 1, mon: 1,
  mardi: 2, tuesday: 2, mar: 2, tue: 2,
  mercredi: 3, wednesday: 3, mer: 3, wed: 3,
  jeudi: 4, thursday: 4, jeu: 4, thu: 4,
  vendredi: 5, friday: 5, ven: 5, fri: 5,
  samedi: 6, saturday: 6, sam: 6, sat: 6,
}

const MONTHS = {
  janvier: 1, january: 1, janv: 1, jan: 1,
  fevrier: 2, february: 2, fev: 2, feb: 2,
  mars: 3, march: 3, mar: 3,
  avril: 4, april: 4, avr: 4, apr: 4,
  mai: 5, may: 5,
  juin: 6, june: 6, jun: 6,
  juillet: 7, july: 7, juil: 7, jul: 7,
  aout: 8, august: 8, aug: 8,
  septembre: 9, september: 9, sept: 9, sep: 9,
  octobre: 10, october: 10, oct: 10,
  novembre: 11, november: 11, nov: 11,
  decembre: 12, december: 12, dec: 12,
}

const STOP_WORDS = new Set([
  "the", "and", "for", "from", "with", "les", "des", "une", "pour", "avec", "chez", "dans", "sur",
  "mon", "mes", "son", "ses", "aux", "par", "this", "that", "today", "hier", "yesterday",
  "aujourdhui", "le", "la", "on", "at", "of",
])

function pad(value) {
  return String(value).padStart(2, "0")
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function stripPunctuation(token) {
  return token.replace(/^[.,;:!?()]+|[.,;:!?()]+$/g, "")
}

function isoFromDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function addDays(iso, delta) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + delta)
  return isoFromDate(date)
}

function validIso(iso) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function isoDate(year, month, day) {
  const iso = `${year}-${pad(month)}-${pad(day)}`
  return validIso(iso) ? iso : null
}

function nextDayOfMonth(today, day) {
  if (day < 1 || day > 31) return null
  const [year, month] = today.split("-").map(Number)
  let candidate = isoDate(year, month, day)
  if (!candidate) return null
  if (candidate < today) {
    const nextMonth = month === 12 ? 1 : month + 1
    const nextYear = month === 12 ? year + 1 : year
    candidate = isoDate(nextYear, nextMonth, day)
  }
  return candidate
}

function resolveDate(token, today) {
  const clean = normalize(stripPunctuation(token))
  if (!clean) return null
  if (TODAY_WORDS.includes(clean)) return today
  if (YESTERDAY_WORDS.includes(clean)) return addDays(today, -1)
  if (DAY_BEFORE_WORDS.includes(clean)) return addDays(today, -2)
  if (TOMORROW_WORDS.includes(clean)) return addDays(today, 1)
  if (clean in WEEKDAYS) {
    const [year, month, day] = today.split("-").map(Number)
    const todayWeekday = new Date(year, month - 1, day).getDay()
    const back = (todayWeekday - WEEKDAYS[clean] + 7) % 7
    return addDays(today, -back)
  }
  const explicit = token.match(EXPLICIT_DATE_RE)
  if (explicit) {
    const iso = `${explicit[1]}-${explicit[2]}-${explicit[3]}`
    return validIso(iso) ? iso : null
  }
  const short = token.match(SHORT_DATE_RE)
  if (short) {
    const day = Number(short[1])
    const month = Number(short[2])
    let year = short[3] ? Number(short[3]) : Number(today.slice(0, 4))
    if (short[3] && short[3].length === 2) year += 2000
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    return isoDate(year, month, day)
  }
  return null
}

/**
 * Resolve multi-token date expressions (le 25, on March 3, 3 mars, day before yesterday).
 * @param {string[]} tokens
 * @param {string} today
 * @returns {{date: string, consumed: Set<number>}|null}
 */
function resolveDateExpression(tokens, today) {
  const normalized = tokens.map((token) => normalize(stripPunctuation(token)))
  const year = Number(today.slice(0, 4))

  for (let index = 0; index < tokens.length; index += 1) {
    const word = normalized[index]
    const next = normalized[index + 1]
    const nextNext = normalized[index + 2]

    if ((word === "day" && next === "before" && nextNext === "yesterday") ||
      (word === "the" && next === "day" && nextNext === "before" && normalized[index + 3] === "yesterday")) {
      const size = word === "the" ? 4 : 3
      const consumed = new Set(Array.from({ length: size }, (_, offset) => index + offset))
      return { date: addDays(today, -2), consumed }
    }
    if (word === "avant" && next === "hier") {
      return { date: addDays(today, -2), consumed: new Set([index, index + 1]) }
    }
    if (DAY_ONLY_RE.test(word) && next) {
      if (next in MONTHS && nextNext && /^\d{1,2}$/.test(nextNext)) {
        const day = Number(nextNext)
        const iso = isoDate(year, MONTHS[next], day)
        if (iso) return { date: iso, consumed: new Set([index, index + 1, index + 2]) }
      }
      if (/^\d{1,2}$/.test(next) && nextNext && nextNext in MONTHS) {
        const iso = isoDate(year, MONTHS[nextNext], Number(next))
        if (iso) return { date: iso, consumed: new Set([index, index + 1, index + 2]) }
      }
      if (/^\d{1,2}$/.test(next)) {
        const iso = nextDayOfMonth(today, Number(next))
        if (iso) return { date: iso, consumed: new Set([index, index + 1]) }
      }
    }
    if (word in MONTHS && next && /^\d{1,2}$/.test(next)) {
      const iso = isoDate(year, MONTHS[word], Number(next))
      if (iso) return { date: iso, consumed: new Set([index, index + 1]) }
    }
    if (/^\d{1,2}$/.test(word) && next in MONTHS) {
      const iso = isoDate(year, MONTHS[next], Number(word))
      if (iso) return { date: iso, consumed: new Set([index, index + 1]) }
    }
  }
  return null
}

function parseNumberString(value) {
  let raw = String(value || "").replace(/\s+/g, "")
  if (raw.includes(",") && raw.includes(".")) {
    if (raw.lastIndexOf(",") > raw.lastIndexOf(".")) raw = raw.replace(/\./g, "").replace(",", ".")
    else raw = raw.replace(/,/g, "")
  } else {
    raw = raw.replace(",", ".")
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null
  const number = Number(raw)
  if (!Number.isFinite(number) || number <= 0) return null
  return Math.round(number * 100)
}

function parseAmountExpression(tokens, reserved) {
  let best = null
  const consider = (candidate) => {
    if (!best || candidate.score > best.score) best = candidate
  }
  for (let index = 0; index < tokens.length; index += 1) {
    if (reserved.has(index)) continue
    const token = stripPunctuation(tokens[index])
    if (!token) continue
    if (CURRENCY_RE.test(token)) continue

    const next = index + 1 < tokens.length && !reserved.has(index + 1) ? stripPunctuation(tokens[index + 1]) : null
    if (/^[+-]?\d{1,3}$/.test(token) && next && /^\d{3}(?:[.,]\d{1,2})?(?:€|eur|euros?|\$|£)?$/i.test(next) && !CURRENCY_RE.test(next)) {
      const merged = `${token}${next.replace(/[€$£]|eur|euros?/i, "")}`
      const sign = merged.startsWith("+") ? "+" : merged.startsWith("-") ? "-" : ""
      const amount = parseNumberString(merged.replace(/^[+-]/, ""))
      if (amount !== null) {
        consider({ amount, sign, index, end: index + 1, score: 8 + index * 0.01 })
        continue
      }
    }

    const match = token.match(AMOUNT_RE)
    if (!match) continue
    const digits = match[2] ?? match[3]
    if (!digits) continue
    const amount = parseNumberString(digits)
    if (amount === null) continue
    const score = (match[2] && /[.,]/.test(match[2]) ? 3 : 0) +
      (/[€$£]|eur|usd|chf|cad/i.test(token) ? 4 : 0) +
      index * 0.01
    consider({ amount, sign: match[1] || "", index, end: index, score })
  }
  if (!best) return null
  const consumed = new Set()
  for (let index = best.index; index <= best.end; index += 1) consumed.add(index)
  if (best.index - 1 >= 0 && !reserved.has(best.index - 1) && CURRENCY_RE.test(stripPunctuation(tokens[best.index - 1]))) consumed.add(best.index - 1)
  if (best.end + 1 < tokens.length && !reserved.has(best.end + 1) && CURRENCY_RE.test(stripPunctuation(tokens[best.end + 1]))) consumed.add(best.end + 1)
  return { amount: best.amount, sign: best.sign, consumed }
}

function matchCategory(entries, categories) {
  let best = null
  entries.forEach(({ token, index }) => {
    const norm = normalize(stripPunctuation(token))
    if (norm.length < 3) return
    categories.forEach((category) => {
      const name = normalize(category.name)
      const aliases = CATEGORY_ALIASES[category.id] || []
      let score = 0
      if (name === norm) score = 10 + norm.length
      else if (name.startsWith(norm)) score = 6 + norm.length
      else if (norm.startsWith(name) && name.length >= 4) score = 5 + name.length
      else if (aliases.includes(norm)) score = 8 + norm.length
      else if (aliases.some((alias) => alias.startsWith(norm) && norm.length >= 4)) score = 4 + norm.length
      if (!score) return
      if (!best || score > best.score) best = { category, index, score }
    })
  })
  return best
}

function matchAccount(entries, accounts) {
  if (!accounts.length) return null
  let best = null
  entries.forEach(({ token, index }) => {
    const norm = normalize(stripPunctuation(token))
    if (norm.length < 3) return
    accounts.forEach((account) => {
      const name = normalize(account.name)
      let score = 0
      if (name === norm) score = 10 + norm.length
      else if (name.startsWith(norm)) score = 6 + norm.length
      else if (norm.startsWith(name) && name.length >= 4) score = 5 + name.length
      else {
        for (const words of Object.values(ACCOUNT_GROUPS)) {
          const inGroup = words.some((word) => name.includes(word))
          if (inGroup && words.some((word) => word === norm || (norm.length >= 4 && word.startsWith(norm)))) {
            score = 7 + norm.length
            break
          }
        }
      }
      if (!score) return
      if (!best || score > best.score) best = { account, index, score }
    })
  })
  return best
}

function matchLearned(entries, learned, categories) {
  if (!learned) return null
  for (const { token } of entries) {
    const word = normalize(stripPunctuation(token))
    if (word.length < 3) continue
    const categoryId = learned[word]
    if (!categoryId) continue
    const category = categories.find((item) => item.id === categoryId)
    if (category) return category
  }
  return null
}

/**
 * Learn note-word → category associations from past transactions.
 * A word needs at least `minCount` occurrences and a strict winner.
 * @param {Array<{type: string, categoryId: string, note?: string}>} transactions
 * @param {{minCount?: number}} [options]
 * @returns {Record<string, string>}
 */
export function learnCategoryMap(transactions = [], { minCount = 2 } = {}) {
  /** @type {Map<string, Map<string, number>>} */
  const counts = new Map()
  for (const tx of transactions) {
    if (!tx || !tx.categoryId || !tx.note) continue
    if (tx.type !== "expense" && tx.type !== "income") continue
    const words = normalize(tx.note).split(/[^a-z0-9]+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    for (const word of new Set(words)) {
      const byCategory = counts.get(word) || new Map()
      byCategory.set(tx.categoryId, (byCategory.get(tx.categoryId) || 0) + 1)
      counts.set(word, byCategory)
    }
  }
  /** @type {Record<string, string>} */
  const learned = {}
  for (const [word, byCategory] of counts) {
    const ranked = [...byCategory.entries()].sort((a, b) => b[1] - a[1])
    if (ranked[0][1] < minCount) continue
    if (ranked[1] && ranked[1][1] === ranked[0][1]) continue
    learned[word] = ranked[0][0]
  }
  return learned
}

/**
 * Parse a free-form expense or income line.
 * @param {string} input
 * @param {{categories?: Array<{id: string, name: string, type: string}>, accounts?: Array<{id: string, name: string}>, today?: string, learned?: Record<string, string>}} [context]
 * @returns {{amount: number, type: "expense"|"income", categoryId: string, accountId: string, date: string, note: string} | null}
 */
export function parseQuickAdd(input, { categories = [], accounts = [], today = todayLocal(), learned = null, currency = "EUR" } = {}) {
  let raw = String(input || "").replace(/[\u00A0\u202F]/g, " ").trim()
  // Zero-decimal currencies (ariary): "1 500 000 Ar" and "5.000" are whole amounts.
  const whole = currencyDigits(currency) === 0
  if (whole) raw = raw.replace(/(\d)[ .,](?=\d{3}(?!\d))/g, "$1").replace(/(\d)\s*(?:ariary|mga|ar)(?![a-z])/gi, "$1")
  if (!raw) return null
  const tokens = raw.split(/\s+/).filter(Boolean)
  if (!tokens.length) return null

  const dateExpression = resolveDateExpression(tokens, today)
  const dateConsumed = dateExpression ? dateExpression.consumed : new Set()

  const amountResult = parseAmountExpression(tokens, dateConsumed)
  if (!amountResult) return null

  const consumed = new Set([...dateConsumed, ...amountResult.consumed])
  let date = dateExpression ? dateExpression.date : today
  if (!dateExpression) {
    for (let index = 0; index < tokens.length; index += 1) {
      if (consumed.has(index)) continue
      const resolved = resolveDate(tokens[index], today)
      if (resolved) {
        date = resolved
        consumed.add(index)
        break
      }
    }
  }

  let explicitType = null
  if (amountResult.sign === "+") explicitType = "income"
  if (amountResult.sign === "-") explicitType = "expense"

  const remaining = () => tokens
    .map((token, index) => ({ token, index }))
    .filter((entry) => !consumed.has(entry.index))

  const incomeWords = []
  remaining().forEach(({ token, index }) => {
    const norm = normalize(stripPunctuation(token))
    if (INCOME_WORDS.includes(norm)) incomeWords.push(index)
  })

  const type = explicitType || (incomeWords.length ? "income" : "expense")
  const typedCategories = categories.filter((category) => category.type === type || !category.type)

  const remainingEntries = remaining()
  const categoryMatch = matchCategory(remainingEntries, typedCategories)
  const accountEntries = remainingEntries.filter((entry) => entry.index !== categoryMatch?.index)
  const accountMatch = matchAccount(accountEntries, accounts)
  if (accountMatch) consumed.add(accountMatch.index)

  let learnedCategory = null
  if (!categoryMatch) {
    learnedCategory = matchLearned(accountEntries, learned, typedCategories)
  }

  const note = remaining()
    .map(({ token }) => stripPunctuation(token))
    .filter(Boolean)
    .join(" ")
    .trim()

  const fallbackCategory = typedCategories.find((category) => category.id === (type === "income" ? "other-income" : "other")) || typedCategories[0]
  return {
    amount: whole ? Math.round(amountResult.amount / 100) : amountResult.amount,
    type,
    categoryId: categoryMatch?.category.id || learnedCategory?.id || fallbackCategory?.id || "",
    accountId: accountMatch?.account.id || accounts[0]?.id || "",
    date,
    note,
  }
}

export default parseQuickAdd
