/**
 * "Reste à vivre" plan: four monthly figures turned into a daily allowance and
 * into a real starting budget. Amounts are integer minor units.
 */
import { daysInMonthKey, monthKey, todayLocal } from "./dates.js"

export const PLAN_KEY = "marge-plan"
const FIELDS = ["income", "rent", "bills", "savings"]

const positive = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0)

/**
 * @param {{income?: number, rent?: number, bills?: number, savings?: number, spent?: number|null}} input
 *   `spent` null/undefined means "estimate it from the day of the month".
 * @param {Date} [now]
 */
export function computePlan(input, now = new Date()) {
  const [income, rent, bills, savings] = FIELDS.map((key) => positive(input?.[key]))
  const today = todayLocal(now)
  const days = daysInMonthKey(monthKey(today)) || 30
  const day = Number(today.slice(8, 10))
  const free = income - rent - bills - savings
  const estimate = Math.round((Math.max(0, free) * (day - 1)) / days)
  const spent = input?.spent == null ? estimate : positive(input.spent)
  const left = Math.max(0, free - spent)
  const remainingDays = days - day + 1
  return {
    income, rent, bills, savings, spent, estimate, free, left, remainingDays,
    daily: Math.floor(left / remainingDays),
  }
}

/**
 * Turn a plan into recurring rules and a monthly envelope. Never touches a
 * state that already holds transactions or recurring rules.
 * @param {object} state
 * @param {object} input same shape as `computePlan`
 * @param {{now?: Date, locale?: "fr"|"en"}} [options]
 */
export function applyPlan(state, input, { now = new Date(), locale = state.settings.locale } = {}) {
  const plan = computePlan(input, now)
  if (!plan.income || state.transactions.length || state.recurring.length) return state
  const today = todayLocal(now)
  const accountId = state.accounts[0].id
  const fr = locale === "fr"
  const rule = (id, type, amount, categoryId, note) => ({
    id, type, amount, categoryId, accountId, note, frequency: "monthly",
    startDate: `${monthKey(today)}-01`,
  })
  const recurring = [
    rule("rec-plan-income", "income", plan.income, "salary", fr ? "Revenu mensuel" : "Monthly income"),
    plan.rent && rule("rec-plan-rent", "expense", plan.rent, "housing", fr ? "Loyer" : "Rent"),
    plan.bills && rule("rec-plan-bills", "expense", plan.bills, "bills", fr ? "Charges fixes" : "Fixed bills"),
  ].filter(Boolean)
  const stamp = now.toISOString()
  const transactions = plan.spent
    ? [{
        id: "tx-plan-spent", type: "expense", amount: plan.spent, categoryId: "other", accountId,
        note: fr ? "Déjà dépensé ce mois-ci" : "Already spent this month",
        date: today, createdAt: stamp, updatedAt: stamp,
      }]
    : []
  const envelope = plan.income - plan.savings
  return {
    ...state,
    recurring,
    transactions,
    budgets: { ...state.budgets, total: { ...state.budgets.total, default: envelope > 0 ? envelope : null } },
    settings: { ...state.settings, onboardingDone: true, workspace: "user", tourDone: true },
  }
}

/** Keep the landing simulator's figures until the app absorbs them. */
export function savePlan(input, storage = globalThis.localStorage) {
  try { storage?.setItem(PLAN_KEY, JSON.stringify(input)) } catch { /* best effort */ }
}

/** Read a pending plan without consuming it: state init must stay repeatable. @returns {object|null} */
export function readPlan(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(PLAN_KEY) || "null")
    return parsed && typeof parsed === "object" ? parsed : null
  } catch {
    return null
  }
}

export function clearPlan(storage = globalThis.localStorage) {
  try { storage?.removeItem(PLAN_KEY) } catch { /* best effort */ }
}
