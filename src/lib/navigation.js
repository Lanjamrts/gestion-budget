/** Section metadata shared by the desktop rail and mobile navigation. */
const overview = { key: "overview", icon: "dashboard", label: "nav.overview" }
const transactions = { key: "transactions", icon: "creditCard", label: "nav.transactions" }
const budgets = { key: "budgets", icon: "target", label: "nav.budgets" }
const goals = { key: "goals", icon: "sparkles", label: "nav.goals" }
const accounts = { key: "accounts", icon: "wallet", label: "nav.accounts" }
const categories = { key: "categories", icon: "package", label: "nav.categories" }
const recurring = { key: "recurring", icon: "repeat", label: "recurring.title" }
const reports = { key: "reports", icon: "calculator", label: "nav.reports" }
const review = { key: "review", icon: "calendar", label: "nav.review" }
const settings = { key: "settings", icon: "settings", label: "nav.settings" }

export const NAV_GROUPS = [
  { label: null, items: [overview] },
  { label: "nav.groupMoney", items: [transactions, budgets, accounts] },
  { label: "nav.groupPlan", items: [goals, recurring, categories] },
  { label: "nav.groupInsights", items: [reports, review] },
  { label: "nav.groupSystem", items: [settings] },
]

export const PRIMARY_NAV = [overview, transactions, budgets, reports]
export const MORE_NAV = [goals, accounts, categories, recurring, review, settings]
export const NAV = [overview, transactions, budgets, goals, accounts, categories, recurring, reports, review, settings]
