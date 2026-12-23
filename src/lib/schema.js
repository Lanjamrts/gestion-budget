/**
 * Versioned storage schema, runtime validation and legacy migration.
 * Every value read from storage passes through here before reaching React.
 */
import { activeBook } from "./book.js"
import { toMinor, isCurrencyCode } from "./money.js"
import { isValidISODate, isValidMonthKey, todayLocal } from "./dates.js"

export const SCHEMA_VERSION = 2
const BOOK = activeBook()
export const STORAGE_KEY = BOOK === "EUR" ? "budget-state-v1" : `budget-state-v1:${BOOK}`
export const BACKUP_KEY = "budget-legacy-backup"
export const CORRUPTED_BACKUP_KEY = "budget-corrupted-backup"
export const LEGACY_KEYS = {
  transactions: "budget-transactions",
  limits: "budget-limits",
  theme: "budget-theme",
}

/**
 * Curated, low-saturation palette shared by both themes (12 colours).
 * @type {string[]}
 */
export const CATEGORY_PALETTE = [
  "#055031", "#467550", "#558583", "#155163", "#9E714D", "#5C3D1B",
  "#7A724F", "#864845", "#AD6968", "#694368", "#5C7DA4", "#615D93",
]

/**
 * Dark-theme counterparts of the tonal category palette (OKLCH, chroma .05–.09).
 * @type {string[]}
 */
export const CATEGORY_PALETTE_DARK = [
  "#769B7F", "#B8D69D", "#72BBAF", "#9FE6FB", "#B98F6C", "#E7BA83",
  "#AAA471", "#F7AEAC", "#C6857B", "#E1AACF", "#B4D3FD", "#B7ACDF",
]

/**
 * Resolve a stored light-palette colour to its dark-theme counterpart.
 * @param {string} color
 * @param {"light"|"dark"} theme
 * @returns {string}
 */
export function resolveCategoryColor(color, theme = "light") {
  if (theme !== "dark") return color
  const index = CATEGORY_PALETTE.indexOf(color)
  return index === -1 ? color : CATEGORY_PALETTE_DARK[index]
}

/**
 * Default categories. `nameKey` resolves through i18n; `name` is the French
 * fallback used when no translation exists (e.g. user-renamed categories).
 * @type {Array<{id: string, name: string, nameKey: string, icon: string, color: string, type: "income"|"expense", archived: boolean, order: number}>}
 */
export const DEFAULT_CATEGORIES = [
  { id: "housing", name: "Logement", nameKey: "category.housing", icon: "home", color: CATEGORY_PALETTE[0], type: "expense", archived: false, order: 0 },
  { id: "groceries", name: "Alimentation", nameKey: "category.groceries", icon: "basket", color: CATEGORY_PALETTE[1], type: "expense", archived: false, order: 1 },
  { id: "transport", name: "Transport", nameKey: "category.transport", icon: "car", color: CATEGORY_PALETTE[2], type: "expense", archived: false, order: 2 },
  { id: "health", name: "Santé", nameKey: "category.health", icon: "heart", color: CATEGORY_PALETTE[3], type: "expense", archived: false, order: 3 },
  { id: "leisure", name: "Loisirs", nameKey: "category.leisure", icon: "gamepad", color: CATEGORY_PALETTE[4], type: "expense", archived: false, order: 4 },
  { id: "shopping", name: "Achats", nameKey: "category.shopping", icon: "bag", color: CATEGORY_PALETTE[5], type: "expense", archived: false, order: 5 },
  { id: "bills", name: "Factures", nameKey: "category.bills", icon: "receipt", color: CATEGORY_PALETTE[6], type: "expense", archived: false, order: 6 },
  { id: "education", name: "Éducation", nameKey: "category.education", icon: "graduation", color: CATEGORY_PALETTE[7], type: "expense", archived: false, order: 7 },
  { id: "subscriptions", name: "Abonnements", nameKey: "category.subscriptions", icon: "repeat", color: CATEGORY_PALETTE[10], type: "expense", archived: false, order: 8 },
  { id: "other", name: "Autre", nameKey: "category.other", icon: "package", color: CATEGORY_PALETTE[11], type: "expense", archived: false, order: 9 },
  { id: "salary", name: "Salaire", nameKey: "category.salary", icon: "briefcase", color: CATEGORY_PALETTE[0], type: "income", archived: false, order: 10 },
  { id: "freelance", name: "Freelance", nameKey: "category.freelance", icon: "laptop", color: CATEGORY_PALETTE[2], type: "income", archived: false, order: 11 },
  { id: "gifts", name: "Cadeaux", nameKey: "category.gifts", icon: "gift", color: CATEGORY_PALETTE[8], type: "income", archived: false, order: 12 },
  { id: "investments", name: "Investissements", nameKey: "category.investments", icon: "trending", color: CATEGORY_PALETTE[9], type: "income", archived: false, order: 13 },
  { id: "other-income", name: "Autres revenus", nameKey: "category.other-income", icon: "circle-plus", color: CATEGORY_PALETTE[11], type: "income", archived: false, order: 14 },
]

/** Legacy category-id → current category-id. */
export const LEGACY_CATEGORY_MAP = {
  loyer: "housing",
  food: "groceries",
  transport: "transport",
  sante: "health",
  loisirs: "leisure",
  shopping: "shopping",
  factures: "bills",
  autre: "other",
}

const TRANSACTION_TYPES = new Set(["income", "expense", "transfer"])
const CATEGORY_TYPES = new Set(["income", "expense"])
const ACCOUNT_TYPES = new Set(["cash", "bank", "mobile-money", "savings", "card"])
const FREQUENCIES = new Set(["weekly", "monthly", "yearly"])
const THEMES = new Set(["system", "light", "dark"])
const LOCALES = new Set(["fr", "en"])

/**
 * @typedef {object} Transaction
 * @property {string} id
 * @property {"income"|"expense"|"transfer"} type
 * @property {number} amount integer minor units > 0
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
 * @typedef {object} Category
 * @property {string} id
 * @property {string} name
 * @property {string} [nameKey]
 * @property {string} icon key from the icon set
 * @property {string} color
 * @property {"income"|"expense"} type
 * @property {boolean} archived
 * @property {number} order
 */
/**
 * @typedef {object} BudgetState
 * @property {Record<string, number|null>} defaults null means "no limit".
 * @property {Record<string, Record<string, number|null>>} byMonth
 * @property {{default: number|null, byMonth: Record<string, number|null>}} total
 */
/**
 * @typedef {object} Account
 * @property {string} id
 * @property {string} name
 * @property {string} [nameKey]
 * @property {"cash"|"bank"|"mobile-money"|"savings"|"card"} type
 * @property {number} openingBalance minor units
 * @property {string} [currency]
 * @property {boolean} archived
 */
/**
 * @typedef {object} Goal
 * @property {string} id
 * @property {string} name
 * @property {number} target minor units
 * @property {number} saved minor units
 * @property {string} [deadline]
 * @property {string} color
 * @property {Array<{id: string, amount: number, date: string}>} contributions
 */
/**
 * @typedef {object} RecurringRule
 * @property {string} id
 * @property {"income"|"expense"} type
 * @property {number} amount minor units
 * @property {string} categoryId
 * @property {string} accountId
 * @property {string} note
 * @property {"weekly"|"monthly"|"yearly"} frequency
 * @property {string} startDate
 * @property {string} [endDate]
 * @property {string} [lastGeneratedDate]
 */
/**
 * @typedef {object} Settings
 * @property {"fr"|"en"} locale
 * @property {string} currency ISO 4217
 * @property {number} firstDayOfWeek 0=Sunday … 6=Monday
 * @property {";"|","} csvSeparator
 * @property {"system"|"light"|"dark"} theme
 * @property {boolean} onboardingDone legacy flag kept for migrations
 * @property {"demo"|"user"} workspace
 * @property {boolean} tourDone
 * @property {string|null} demoMonth
 */
/**
 * @typedef {object} BudgetStateRoot
 * @property {number} version
 * @property {Transaction[]} transactions
 * @property {Category[]} categories
 * @property {BudgetState} budgets
 * @property {Account[]} accounts
 * @property {Goal[]} goals
 * @property {RecurringRule[]} recurring
 * @property {Settings} settings
 */

/**
 * Build a clean, empty state. No sample transactions are ever included.
 * @returns {BudgetStateRoot}
 */
export function createDefaultState() {
  return {
    version: SCHEMA_VERSION,
    transactions: [],
    categories: DEFAULT_CATEGORIES.map((category) => ({ ...category })),
    budgets: { defaults: {}, byMonth: {}, total: { default: null, byMonth: {} } },
    accounts: [
      {
        id: "account-default",
        name: "Compte courant",
        nameKey: "account.default",
        type: "bank",
        openingBalance: 0,
        currency: null,
        archived: false,
      },
    ],
    goals: [],
    recurring: [],
    settings: {
      locale: "fr",
      currency: "EUR",
      firstDayOfWeek: 1,
      csvSeparator: ";",
      theme: "light",
      onboardingDone: false,
      workspace: "user",
      tourDone: false,
      demoMonth: null,
    },
  }
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

/**
 * @param {unknown} value
 * @returns {number|null} a safe integer, or null.
 */
function safeInteger(value) {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const parsed = Number(value.trim())
    return Number.isSafeInteger(parsed) ? parsed : null
  }
  return null
}

/**
 * Repair a limit value: null/"none" means no limit, otherwise a non-negative
 * integer or null when invalid.
 * @param {unknown} value
 * @returns {number|null}
 */
function normalizeLimit(value) {
  if (value === null || value === undefined || value === "none" || value === "") return null
  const integer = safeInteger(value)
  return integer !== null && integer >= 0 ? integer : null
}

/**
 * Validate one transaction; returns null for malformed items so callers can
 * drop them instead of crashing.
 * @param {unknown} raw
 * @param {string[]} accountIds
 * @param {string[]} categoryIds
 * @param {string[]} [issues]
 * @returns {Transaction|null}
 */
export function validateTransaction(raw, accountIds, categoryIds, issues = []) {
  if (!isObject(raw)) {
    issues.push("transaction:not-object")
    return null
  }
  if (typeof raw.id !== "string" || !raw.id) {
    issues.push("transaction:missing-id")
    return null
  }
  if (!TRANSACTION_TYPES.has(raw.type)) {
    issues.push("transaction:invalid-type")
    return null
  }
  const amount = safeInteger(raw.amount)
  if (amount === null || amount <= 0) {
    issues.push("transaction:invalid-amount")
    return null
  }
  if (!isValidISODate(raw.date)) {
    issues.push("transaction:invalid-date")
    return null
  }
  let categoryId = typeof raw.categoryId === "string" ? raw.categoryId : ""
  if (!categoryIds.includes(categoryId)) {
    issues.push("transaction:unknown-category")
    categoryId = raw.type === "income" ? "other-income" : "other"
    if (!categoryIds.includes(categoryId)) categoryId = categoryIds[0]
  }
  let accountId = typeof raw.accountId === "string" ? raw.accountId : accountIds[0]
  if (!accountIds.includes(accountId)) {
    issues.push("transaction:unknown-account")
    accountId = accountIds[0]
  }
  const fallbackTime = `${raw.date}T12:00:00.000Z`
  return {
    id: raw.id,
    type: raw.type,
    amount,
    categoryId,
    note: typeof raw.note === "string" ? raw.note : "",
    date: raw.date,
    accountId,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : fallbackTime,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : fallbackTime,
    ...(typeof raw.recurringId === "string" ? { recurringId: raw.recurringId } : {}),
    ...(typeof raw.transferId === "string" ? { transferId: raw.transferId } : {}),
    ...(raw.transferDirection === "in" || raw.transferDirection === "out"
      ? { transferDirection: raw.transferDirection }
      : {}),
  }
}

/**
 * Validate one category.
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {Category|null}
 */
export function validateCategory(raw, issues = []) {
  if (!isObject(raw) || typeof raw.id !== "string" || !raw.id || typeof raw.name !== "string") {
    issues.push("category:missing-id-or-name")
    return null
  }
  const type = CATEGORY_TYPES.has(raw.type) ? raw.type : "expense"
  if (raw.type !== type) issues.push("category:invalid-type")
  const order = safeInteger(raw.order)
  return {
    id: raw.id,
    name: raw.name,
    ...(typeof raw.nameKey === "string" ? { nameKey: raw.nameKey } : {}),
    icon: typeof raw.icon === "string" && raw.icon ? raw.icon : "package",
    color: typeof raw.color === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.color) ? raw.color : CATEGORY_PALETTE[11],
    type,
    archived: raw.archived === true,
    order: order === null ? 0 : order,
  }
}

/**
 * Validate one account.
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {Account|null}
 */
export function validateAccount(raw, issues = []) {
  if (!isObject(raw) || typeof raw.id !== "string" || !raw.id) {
    issues.push("account:missing-id")
    return null
  }
  const openingBalance = safeInteger(raw.openingBalance) ?? 0
  return {
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "Account",
    ...(typeof raw.nameKey === "string" ? { nameKey: raw.nameKey } : {}),
    type: ACCOUNT_TYPES.has(raw.type) ? raw.type : "bank",
    openingBalance,
    ...(isCurrencyCode(raw.currency) ? { currency: raw.currency } : {}),
    archived: raw.archived === true,
  }
}

/**
 * Validate one savings goal.
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {Goal|null}
 */
export function validateGoal(raw, issues = []) {
  if (!isObject(raw) || typeof raw.id !== "string" || !raw.id || typeof raw.name !== "string") {
    issues.push("goal:missing-id-or-name")
    return null
  }
  const target = safeInteger(raw.target)
  if (target === null || target <= 0) {
    issues.push("goal:invalid-target")
    return null
  }
  const saved = Math.max(0, safeInteger(raw.saved) ?? 0)
  const contributions = Array.isArray(raw.contributions)
    ? raw.contributions.flatMap((entry) => {
        const amount = isObject(entry) ? safeInteger(entry.amount) : null
        const date = isObject(entry) ? entry.date : null
        if (amount === null || !isValidISODate(date)) {
          issues.push("goal:invalid-contribution")
          return []
        }
        return [{
          id: typeof entry.id === "string" ? entry.id : `contribution-${date}-${amount}`,
          amount,
          date,
        }]
      })
    : []
  return {
    id: raw.id,
    name: raw.name,
    target,
    saved,
    ...(isValidISODate(raw.deadline) ? { deadline: raw.deadline } : {}),
    color: typeof raw.color === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : CATEGORY_PALETTE[4],
    contributions,
  }
}

/**
 * Validate one recurring rule.
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {RecurringRule|null}
 */
export function validateRecurring(raw, issues = []) {
  if (!isObject(raw) || typeof raw.id !== "string" || !raw.id) {
    issues.push("recurring:missing-id")
    return null
  }
  const amount = safeInteger(raw.amount)
  if (!["income", "expense"].includes(raw.type) || amount === null || amount <= 0) {
    issues.push("recurring:invalid-amount-or-type")
    return null
  }
  if (!isValidISODate(raw.startDate)) {
    issues.push("recurring:invalid-start-date")
    return null
  }
  return {
    id: raw.id,
    type: raw.type,
    amount,
    categoryId: typeof raw.categoryId === "string" ? raw.categoryId : "other",
    accountId: typeof raw.accountId === "string" ? raw.accountId : "account-default",
    note: typeof raw.note === "string" ? raw.note : "",
    frequency: FREQUENCIES.has(raw.frequency) ? raw.frequency : "monthly",
    startDate: raw.startDate,
    ...(isValidISODate(raw.endDate) ? { endDate: raw.endDate } : {}),
    ...(isValidISODate(raw.lastGeneratedDate) ? { lastGeneratedDate: raw.lastGeneratedDate } : {}),
  }
}

/**
 * Validate and repair settings, filling missing values from defaults.
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {Settings}
 */
export function validateSettings(raw, issues = []) {
  const defaults = createDefaultState().settings
  if (!isObject(raw)) {
    issues.push("settings:not-object")
    return { ...defaults }
  }
  const locale = LOCALES.has(raw.locale) ? raw.locale : defaults.locale
  const currency = isCurrencyCode(raw.currency) ? raw.currency : defaults.currency
  if (raw.locale !== locale || raw.currency !== currency) issues.push("settings:invalid-locale-or-currency")
  const firstDayOfWeek = Number.isInteger(raw.firstDayOfWeek) && raw.firstDayOfWeek >= 0 && raw.firstDayOfWeek <= 6
    ? raw.firstDayOfWeek
    : defaults.firstDayOfWeek
  const csvSeparator = raw.csvSeparator === "," ? "," : ";"
  const theme = THEMES.has(raw.theme) ? raw.theme : defaults.theme
  const workspace = raw.workspace === "demo" ? "demo" : "user"
  const tourDone = raw.tourDone === true
  const demoMonth = isValidMonthKey(raw.demoMonth) ? raw.demoMonth : null
  return {
    locale,
    currency,
    firstDayOfWeek,
    csvSeparator,
    theme,
    onboardingDone: raw.onboardingDone === true,
    workspace,
    tourDone,
    demoMonth,
  }
}

/**
 * Validate budgets, coercing malformed values to "no limit".
 * @param {unknown} raw
 * @param {string[]} [issues]
 * @returns {BudgetStateRoot["budgets"]}
 */
export function validateBudgets(raw, issues = []) {
  const empty = createDefaultState().budgets
  if (!isObject(raw)) return empty
  const normalizeMap = (value) => {
    if (!isObject(value)) return {}
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => typeof key === "string")
        .map(([key, limit]) => [key, normalizeLimit(limit)])
    )
  }
  const byMonth = Object.fromEntries(
    Object.entries(isObject(raw.byMonth) ? raw.byMonth : {})
      .filter(([key]) => isValidMonthKey(key))
      .map(([key, value]) => [key, normalizeMap(value)])
  )
  const totalRaw = isObject(raw.total) ? raw.total : {}
  const totalByMonth = Object.fromEntries(
    Object.entries(isObject(totalRaw.byMonth) ? totalRaw.byMonth : {})
      .filter(([key]) => isValidMonthKey(key))
      .map(([key, value]) => [key, normalizeLimit(value)])
  )
  if (Object.keys(byMonth).length !== Object.keys(isObject(raw.byMonth) ? raw.byMonth : {}).length) {
    issues.push("budgets:invalid-month-key")
  }
  return {
    defaults: normalizeMap(raw.defaults),
    byMonth,
    total: { default: normalizeLimit(totalRaw.default), byMonth: totalByMonth },
  }
}

/**
 * Validate a whole state object. Malformed items are dropped or repaired and
 * every action is reported in `issues`; the app never throws on bad storage.
 * @param {unknown} raw
 * @returns {{state: BudgetStateRoot, issues: string[], repaired: boolean}}
 */
export function validateState(raw) {
  const issues = []
  const defaults = createDefaultState()
  if (!isObject(raw)) {
    return { state: defaults, issues: ["root:not-object"], repaired: true }
  }

  const categories = (Array.isArray(raw.categories) ? raw.categories : [])
    .map((entry) => validateCategory(entry, issues))
    .filter(Boolean)
  if (!categories.some((category) => category.type === "income")) {
    categories.push({ ...DEFAULT_CATEGORIES.find((category) => category.id === "other-income") })
    issues.push("categories:no-income-category")
  }
  if (!categories.some((category) => category.type === "expense")) {
    categories.push({ ...DEFAULT_CATEGORIES.find((category) => category.id === "other") })
    issues.push("categories:no-expense-category")
  }
  categories.sort((a, b) => a.order - b.order)

  const accounts = (Array.isArray(raw.accounts) ? raw.accounts : [])
    .map((entry) => validateAccount(entry, issues))
    .filter(Boolean)
  if (!accounts.length) {
    accounts.push({ ...defaults.accounts[0] })
    issues.push("accounts:none")
  }

  const categoryIds = categories.map((category) => category.id)
  const accountIds = accounts.map((account) => account.id)
  const transactions = (Array.isArray(raw.transactions) ? raw.transactions : [])
    .map((entry) => validateTransaction(entry, accountIds, categoryIds, issues))
    .filter(Boolean)

  const goals = (Array.isArray(raw.goals) ? raw.goals : [])
    .map((entry) => validateGoal(entry, issues))
    .filter(Boolean)
  const recurring = (Array.isArray(raw.recurring) ? raw.recurring : [])
    .map((entry) => validateRecurring(entry, issues))
    .filter(Boolean)

  return {
    state: {
      version: SCHEMA_VERSION,
      transactions,
      categories,
      budgets: validateBudgets(raw.budgets, issues),
      accounts,
      goals,
      recurring,
      settings: validateSettings(raw.settings, issues),
    },
    issues,
    repaired: issues.length > 0 || raw.version !== SCHEMA_VERSION,
  }
}

/**
 * Safely parse a JSON string from storage.
 * @param {unknown} value
 * @returns {{value: unknown, ok: boolean}}
 */
function parseStored(value) {
  if (typeof value !== "string" || !value) return { value: null, ok: false }
  try {
    return { value: JSON.parse(value), ok: true }
  } catch {
    return { value: null, ok: false }
  }
}

/**
 * Read the raw stored string without throwing.
 * @param {Storage|null|undefined} storage
 * @returns {{ok: boolean, raw: string|null}}
 */
function readRaw(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    return { ok: true, raw: typeof raw === "string" ? raw : null }
  } catch {
    return { ok: false, raw: null }
  }
}

/**
 * Migrate legacy localStorage keys into the current schema. Legacy data is
 * copied to a backup key first and is never deleted.
 * @param {Storage} storage
 * @param {{currency?: string}} [options]
 * @returns {{state: BudgetStateRoot|null, found: boolean, issues: string[], backedUp: boolean}}
 */
export function migrateLegacy(storage, { currency = "EUR" } = {}) {
  const issues = []
  let rawTransactions
  let rawLimits
  let rawTheme
  try {
    rawTransactions = parseStored(storage.getItem(LEGACY_KEYS.transactions)).value
    rawLimits = parseStored(storage.getItem(LEGACY_KEYS.limits)).value
    rawTheme = storage.getItem(LEGACY_KEYS.theme)
  } catch {
    issues.push("legacy:storage-unavailable")
    return { state: null, found: false, issues, backedUp: false }
  }

  const found = Array.isArray(rawTransactions) || isObject(rawLimits) || typeof rawTheme === "string"
  if (!found) return { state: null, found: false, issues, backedUp: false }

  let backedUp = false
  try {
    storage.setItem(
      BACKUP_KEY,
      JSON.stringify({
        transactions: rawTransactions,
        limits: rawLimits,
        theme: rawTheme,
        migratedAt: new Date().toISOString(),
      })
    )
    backedUp = true
  } catch {
    issues.push("legacy:backup-failed")
  }

  const state = createDefaultState()
  state.settings.currency = isCurrencyCode(currency) ? currency : "EUR"
  state.settings.theme = rawTheme === "dark" || rawTheme === "light" ? rawTheme : state.settings.theme
  state.settings.onboardingDone = false

  if (Array.isArray(rawTransactions)) {
    state.transactions = rawTransactions.flatMap((entry) => {
      if (!isObject(entry)) {
        issues.push("legacy:invalid-transaction")
        return []
      }
      const amount = toMinor(entry.amount, state.settings.currency)
      if (!Number.isSafeInteger(amount) || amount <= 0 || !isValidISODate(entry.date)) {
        issues.push("legacy:invalid-transaction")
        return []
      }
      let categoryId = LEGACY_CATEGORY_MAP[entry.category] || entry.category || "other"
      if (entry.type === "income") {
        const note = String(entry.note || "").toLowerCase()
        if (/salaire|salary|paie/.test(note)) categoryId = "salary"
        else if (/freelance|mission/.test(note)) categoryId = "freelance"
        else if (!["salary", "freelance", "gifts", "investments"].includes(categoryId)) {
          categoryId = "other-income"
        }
      }
      const type = entry.type === "income" ? "income" : "expense"
      return [{
        id: typeof entry.id === "string" ? entry.id : `legacy-${entry.date}-${amount}`,
        type,
        amount,
        categoryId,
        note: typeof entry.note === "string" ? entry.note : "",
        date: entry.date,
        accountId: "account-default",
        createdAt: `${entry.date}T12:00:00.000Z`,
        updatedAt: `${entry.date}T12:00:00.000Z`,
      }]
    })
  }

  if (isObject(rawLimits)) {
    for (const [key, value] of Object.entries(rawLimits)) {
      const mapped = LEGACY_CATEGORY_MAP[key] || key
      const amount = toMinor(value, state.settings.currency)
      if (Number.isSafeInteger(amount) && amount >= 0) state.budgets.defaults[mapped] = amount
    }
  }

  return { state, found: true, issues, backedUp }
}

/**
 * Load the best available state: current schema, then legacy migration,
 * then a clean default. Never throws.
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 * @returns {{state: BudgetStateRoot, source: "storage"|"legacy"|"default", issues: string[], migrated: boolean}}
 */
export function loadState(storage = globalThis.localStorage) {
  const raw = readRaw(storage)
  if (!raw.ok) {
    return {
      state: createDefaultState(),
      source: "default",
      issues: ["storage:unavailable"],
      migrated: false,
      corrupted: false,
      raw: null,
    }
  }
  if (raw.raw !== null) {
    const parsed = parseStored(raw.raw)
    if (parsed.ok && parsed.value) {
      const result = validateState(parsed.value)
      return {
        state: result.state,
        source: "storage",
        issues: result.issues,
        migrated: false,
        corrupted: false,
        raw: null,
      }
    }
    try {
      storage?.setItem(CORRUPTED_BACKUP_KEY, raw.raw)
    } catch {
      /* backup is best-effort */
    }
    return {
      state: createDefaultState(),
      source: "default",
      issues: ["storage:corrupted"],
      migrated: false,
      corrupted: true,
      raw: raw.raw,
    }
  }

  try {
    const migrated = migrateLegacy(storage)
    if (migrated.found && migrated.state) {
      const result = validateState(migrated.state)
      return {
        state: result.state,
        source: "legacy",
        issues: [...migrated.issues, ...result.issues],
        migrated: true,
        corrupted: false,
        raw: null,
      }
    }
  } catch {
    return {
      state: createDefaultState(),
      source: "default",
      issues: ["legacy:read-failed"],
      migrated: false,
      corrupted: false,
      raw: null,
    }
  }

  return {
    state: createDefaultState(),
    source: "default",
    issues: [],
    migrated: false,
    corrupted: false,
    raw: null,
  }
}

/**
 * Serialise a state for storage.
 * @param {BudgetStateRoot} state
 * @returns {string}
 */
export function serializeState(state) {
  return JSON.stringify({ ...state, version: SCHEMA_VERSION })
}

/**
 * Persist a state. The caller handles the returned error via `storageError`.
 * @param {BudgetStateRoot} state
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 * @returns {{ok: boolean, error: string|null}}
 */
export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, serializeState(state))
    return { ok: true, error: null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "storage-error" }
  }
}

/**
 * Check whether localStorage can actually be written to.
 * @param {Storage|null|undefined} [storage=globalThis.localStorage]
 * @returns {boolean}
 */
export function isStorageAvailable(storage = globalThis.localStorage) {
  try {
    if (!storage) return false
    const probe = "__budget_probe__"
    storage.setItem(probe, "1")
    storage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

/**
 * Read and validate a state from an imported JSON backup.
 * @param {string} json
 * @returns {{state: BudgetStateRoot|null, issues: string[], error: string|null}}
 */
export function parseBackup(json) {
  try {
    const parsed = JSON.parse(String(json).replace(/^\uFEFF/, ""))
    if (!isObject(parsed) || !Array.isArray(parsed.transactions)) {
      return { state: null, issues: [], error: "backup:invalid-shape" }
    }
    const result = validateState(parsed)
    return { state: result.state, issues: result.issues, error: null }
  } catch {
    return { state: null, issues: [], error: "backup:invalid-json" }
  }
}

/**
 * Current local date helper re-exported for convenience in migrations.
 * @returns {string}
 */
export function currentDateKey() {
  return todayLocal()
}
