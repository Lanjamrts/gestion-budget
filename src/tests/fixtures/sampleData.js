/**
 * Test fixture: 14 months of coherent sample history. Never shipped.
 * Seeded PRNG, dates relative to `now`, ids stable so snapshots are testable.
 */
import { toMinor } from "../../lib/money.js"
import { addMonths, monthKey, daysInMonthKey, parseISODate } from "../../lib/dates.js"
import { CATEGORY_PALETTE } from "../../lib/schema.js"

export const DEMO_PERSONA = { name: "Camille", workspaceLabel: "Camille" }

/**
 * Small deterministic PRNG (mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let result = value
    result = Math.imul(result ^ (result >>> 15), result | 1)
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61)
    return ((result ^ (result >>> 14)) >>> 0) / 4_294_967_296
  }
}

/**
 * @param {string} key month key.
 * @param {number} day
 * @returns {string}
 */
function dateInMonth(key, day) {
  return `${key}-${String(Math.min(Math.max(1, day), daysInMonthKey(key))).padStart(2, "0")}`
}

/**
 * Generate the demo workspace anchored on `now`.
 * @param {{currency?: string, now?: Date, seed?: number}} [options]
 * @returns {{accounts: import("../../lib/schema.js").Account[], transactions: import("../../lib/schema.js").Transaction[], budgets: import("../../lib/schema.js").BudgetStateRoot["budgets"], goals: import("../../lib/schema.js").Goal[], recurring: import("../../lib/schema.js").RecurringRule[]}}
 */
export function generateDemoData({ currency = "EUR", now = new Date(), seed = 20260817 } = {}) {
  const random = mulberry32(seed)
  const amount = (value) => toMinor(value, currency)
  const currentMonth = monthKey(now)
  const currentDay = now.getDate()
  const todayDate = dateInMonth(currentMonth, currentDay)
  const transactions = []
  let sequence = 0

  const push = ({ type = "expense", categoryId, note, date, major, accountId = "account-checking", extra = {} }) => {
    sequence += 1
    transactions.push({
      id: `tx-demo-${String(sequence).padStart(4, "0")}`,
      type,
      amount: amount(major),
      categoryId,
      note,
      date,
      accountId,
      createdAt: `${date}T09:${String(sequence % 60).padStart(2, "0")}:00.000Z`,
      updatedAt: `${date}T09:${String(sequence % 60).padStart(2, "0")}:00.000Z`,
      ...extra,
    })
  }

  const months = []
  for (let offset = 13; offset >= 0; offset -= 1) {
    const date = addMonths(now, -offset)
    if (!date) continue
    const key = monthKey(date)
    const isCurrent = key === currentMonth
    const lastDay = isCurrent ? currentDay : daysInMonthKey(key)
    months.push({ key, offset, lastDay, isCurrent })
  }

  const summer = [...months].reverse().find((month) => [6, 7].includes(parseISODate(month.key).getMonth()))

  for (const { key, offset, lastDay } of months) {
    const salary = offset <= 4 ? 3280 : 3050
    if (lastDay >= 1) push({ type: "income", categoryId: "salary", note: "Salaire — Atelier Nord", date: dateInMonth(key, 1), major: salary })
    if (lastDay >= 3) push({ categoryId: "housing", note: "Loyer — Rue des Lilas", date: dateInMonth(key, 3), major: 1020 })
    if (lastDay >= 5) {
      const transferId = `transfer-demo-${key}`
      push({
        categoryId: "housing",
        note: "Virement épargne",
        date: dateInMonth(key, 5),
        major: 450,
        extra: { type: "transfer", transferId, transferDirection: "out" },
      })
      push({
        categoryId: "housing",
        note: "Virement épargne",
        date: dateInMonth(key, 5),
        major: 450,
        accountId: "account-savings",
        extra: { type: "transfer", transferId, transferDirection: "in" },
      })
    }
    if (lastDay >= 6) push({ categoryId: "bills", note: "Électricité — EDF", date: dateInMonth(key, 6), major: 78 + random() * 26 })
    if (lastDay >= 8) push({ categoryId: "bills", note: "Internet — Free", date: dateInMonth(key, 8), major: 29.99 })
    if (lastDay >= 12) push({ categoryId: "subscriptions", note: "Téléphone — Orange", date: dateInMonth(key, 12), major: 19.99 })
    if (lastDay >= 14) push({ categoryId: "subscriptions", note: "Netflix", date: dateInMonth(key, 14), major: offset <= 4 ? 17.99 : 13.49 })
    if (lastDay >= 17) push({ categoryId: "subscriptions", note: "Spotify", date: dateInMonth(key, 17), major: 11.99 })
    if (lastDay >= 10) push({ categoryId: "transport", note: "SNCF Abonnement", date: dateInMonth(key, 10), major: 75 })
    if (lastDay >= 21) push({ categoryId: "transport", note: "Taxi G7", date: dateInMonth(key, 21), major: 14 + random() * 16 })

    const groceryDays = [2, 5, 9, 12, 16, 19, 23, 27]
    const merchants = ["Carrefour", "Monoprix", "Lidl", "Marché Saint-Roch", "Franprix", "Boulangerie"]
    for (const day of groceryDays) {
      if (day > lastDay) continue
      const date = dateInMonth(key, day)
      const weekday = parseISODate(date).getDay()
      const weekend = weekday === 0 || weekday === 6 ? 1.35 : 1
      const base = 18 + random() * 52
      push({
        categoryId: "groceries",
        note: merchants[Math.floor(random() * merchants.length)],
        date,
        major: Math.round(base * weekend * 100) / 100,
      })
    }

    if (lastDay >= 12) push({ categoryId: "leisure", note: "Cinéma MK2", date: dateInMonth(key, 12), major: 24 + random() * 9 })
    if (lastDay >= 20) push({ categoryId: "leisure", note: "Brasserie Le Nord", date: dateInMonth(key, 20), major: 38 + random() * 22 })
    if (lastDay >= 18) push({ categoryId: "shopping", note: random() > 0.5 ? "Librairie Le Phare" : "Zara", date: dateInMonth(key, 18), major: 32 + random() * 58 })
    if (lastDay >= 22) push({ categoryId: "health", note: "Pharmacie du Parc", date: dateInMonth(key, 22), major: 12 + random() * 18 })
    if (offset === 3 && lastDay >= 12) push({ categoryId: "shopping", note: "Apple Store — MacBook Air", date: dateInMonth(key, 12), major: 1299 })
    if (offset === 9 && lastDay >= 15) push({ categoryId: "other", note: "Cadeau commun anniversaire", date: dateInMonth(key, 15), major: 64 })
    if (offset === 6 && lastDay >= 2) push({ categoryId: "other", note: "Retrait espèces", date: dateInMonth(key, 2), major: 50 })

    if (summer && summer.key === key) {
      if (lastDay >= 4) push({ categoryId: "leisure", note: "Vol Lisbonne", date: dateInMonth(key, 4), major: 420 })
      if (lastDay >= 7) push({ categoryId: "leisure", note: "Hôtel Baixa", date: dateInMonth(key, 7), major: 780 })
      if (lastDay >= 10) push({ categoryId: "leisure", note: "Cervejaria Ramiro", date: dateInMonth(key, 10), major: 86 })
      if (lastDay >= 11) push({ categoryId: "transport", note: "Tram 28", date: dateInMonth(key, 11), major: 18 })
    }
  }

  const currentExpense = (categoryId) => {
    if (transactions.some((tx) => tx.categoryId === categoryId && tx.type === "expense" && monthKey(tx.date) === currentMonth)) return
    const day = Math.min(currentDay, 5)
    const fallback = { leisure: 62, shopping: 84, groceries: 96, health: 28 }
    push({ categoryId, note: { leisure: "Piscine", shopping: "Fnac", groceries: "Monoprix", health: "Pharmacie" }[categoryId], date: dateInMonth(currentMonth, day), major: fallback[categoryId] || 35 })
  }
  for (const categoryId of ["leisure", "shopping", "groceries", "health"]) currentExpense(categoryId)

  transactions.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))

  const spentThisMonth = {}
  for (const tx of transactions) {
    if (tx.type !== "expense" || monthKey(tx.date) !== currentMonth) continue
    spentThisMonth[tx.categoryId] = (spentThisMonth[tx.categoryId] || 0) + tx.amount
  }
  const limitFor = (categoryId, ratio, fallback) =>
    spentThisMonth[categoryId]
      ? Math.max(100, Math.round((spentThisMonth[categoryId] * ratio) / 100) * 100)
      : amount(fallback)

  const budgets = {
    defaults: {
      housing: amount(1200),
      groceries: amount(420),
      transport: amount(90),
      health: amount(60),
      leisure: amount(150),
      shopping: amount(200),
      bills: amount(140),
      subscriptions: amount(60),
      other: null,
    },
    byMonth: {
      [currentMonth]: {
        housing: amount(1300),
        groceries: limitFor("groceries", 1 / 0.86, 380),
        leisure: limitFor("leisure", 0.7, 120),
        shopping: spentThisMonth.shopping || amount(180),
        health: null,
      },
    },
    total: { default: amount(2400), byMonth: {} },
  }

  const recentKeys = months.slice(-4).map((month) => month.key)
  const goalSaved = amount(1364)
  const goals = [
    {
      id: "goal-demo-lisbon",
      name: "Voyage à Lisbonne",
      target: amount(2200),
      saved: goalSaved,
      deadline: `${addMonths(now, 4)?.getFullYear()}-${String((addMonths(now, 4)?.getMonth() ?? 0) + 1).padStart(2, "0")}-15`,
      color: CATEGORY_PALETTE[0],
      contributions: [
        { id: "contrib-demo-1", amount: amount(350), date: dateInMonth(recentKeys[0], Math.min(8, daysInMonthKey(recentKeys[0]))) },
        { id: "contrib-demo-2", amount: amount(350), date: dateInMonth(recentKeys[1], Math.min(8, daysInMonthKey(recentKeys[1]))) },
        { id: "contrib-demo-3", amount: amount(350), date: dateInMonth(recentKeys[2], Math.min(8, daysInMonthKey(recentKeys[2]))) },
        { id: "contrib-demo-4", amount: goalSaved - amount(1050), date: dateInMonth(recentKeys[3], Math.min(8, Math.max(1, recentKeys[3] === currentMonth ? currentDay : daysInMonthKey(recentKeys[3])))) },
      ],
    },
  ]

  const rules = [
    { id: "rec-demo-salary", type: "income", amount: amount(3280), categoryId: "salary", accountId: "account-checking", note: "Salaire — Atelier Nord", frequency: "monthly", startDate: dateInMonth(currentMonth, 1), lastGeneratedDate: todayDate },
    { id: "rec-demo-rent", type: "expense", amount: amount(1020), categoryId: "housing", accountId: "account-checking", note: "Loyer — Rue des Lilas", frequency: "monthly", startDate: dateInMonth(currentMonth, 3), lastGeneratedDate: todayDate },
    { id: "rec-demo-orange", type: "expense", amount: amount(19.99), categoryId: "subscriptions", accountId: "account-checking", note: "Téléphone — Orange", frequency: "monthly", startDate: dateInMonth(currentMonth, 12), lastGeneratedDate: todayDate },
    { id: "rec-demo-netflix", type: "expense", amount: amount(17.99), categoryId: "subscriptions", accountId: "account-checking", note: "Netflix", frequency: "monthly", startDate: dateInMonth(currentMonth, 14), lastGeneratedDate: todayDate },
    { id: "rec-demo-spotify", type: "expense", amount: amount(11.99), categoryId: "subscriptions", accountId: "account-checking", note: "Spotify", frequency: "monthly", startDate: dateInMonth(currentMonth, 17), lastGeneratedDate: todayDate },
  ]

  const accounts = [
    { id: "account-checking", name: "Checking", type: "bank", openingBalance: amount(1450), archived: false },
    { id: "account-savings", name: "Savings", type: "savings", openingBalance: amount(4200), archived: false },
  ]

  return { accounts, transactions, budgets, goals, recurring: rules }
}
