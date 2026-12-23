/** AI mode: sends the question plus monthly totals (never notes or account names). */
import { money } from "./i18n.js"
import { safeToSpend } from "./safeToSpend.js"

export function summarize(data, categories, today) {
  const { currency, locale } = data.settings
  const fmt = (n) => money(n, currency, locale)
  const months = {}
  for (const t of data.transactions) {
    if (t.date > today || (t.type !== "expense" && t.type !== "income")) continue
    const m = (months[t.date.slice(0, 7)] ||= {})
    const key = t.type === "income" ? "income" : categories.find((c) => c.id === t.categoryId)?.name || "other"
    m[key] = (m[key] || 0) + t.amount
  }
  const recent = Object.keys(months).sort().slice(-3).map((month) => [month, Object.fromEntries(Object.entries(months[month]).map(([k, v]) => [k, fmt(v)]))])
  const safe = safeToSpend({ transactions: data.transactions, budgets: data.budgets, recurring: data.recurring, accounts: data.accounts, month: today.slice(0, 7), asOfDay: Number(today.slice(8)) })
  return { today, currency, months: Object.fromEntries(recent), leftThisMonth: fmt(Math.max(0, safe.left)), perDay: fmt(safe.daily) }
}

export async function askAI(messages, summary) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: messages.map(({ me, text }) => ({ me: Boolean(me), text })), summary }),
  })
  const json = await response.json().catch(() => ({}))
  if (!response.ok || !json.text) throw new Error(json.error || String(response.status))
  return json.text
}
