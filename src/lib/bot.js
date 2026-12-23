/** Offline assistant: keyword rules over the person's own data. */
import { parseQuickAdd } from "./quickAdd.js"
import { safeToSpend } from "./safeToSpend.js"
import { money } from "./i18n.js"

const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

export function answer(input, { data, categories, today }) {
  const { currency, locale } = data.settings
  const fr = locale === "fr"
  const q = plain(input)
  const fmt = (n) => money(n, currency, locale)
  const month = today.slice(0, 7)
  const txs = data.transactions.filter((t) => t.date.startsWith(month) && t.date <= today)
  const total = (list) => list.reduce((sum, t) => sum + t.amount, 0)
  const spent = txs.filter((t) => t.type === "expense")

  const asking = /\?|combien|how much|reste|left|quel|what|total|solde/.test(q)
  if (!asking && /\d/.test(q)) {
    const draft = parseQuickAdd(input.replace(/^\s*(ajoute[rz]?|add)\s+/i, ""), { categories, accounts: data.accounts, today, currency })
    if (draft) {
      const name = categories.find((c) => c.id === draft.categoryId)?.name || ""
      const kind = draft.type === "income" ? (fr ? "Revenu" : "Income") : (fr ? "Dépense" : "Expense")
      return { draft, text: `${kind} : ${fmt(draft.amount)}, ${name}, ${draft.date}. ${fr ? "Je l’enregistre ?" : "Save it?"}` }
    }
  }
  if (/reste|left|par jour|per day|daily/.test(q)) {
    const safe = safeToSpend({ transactions: data.transactions, budgets: data.budgets, recurring: data.recurring, accounts: data.accounts, month, asOfDay: Number(today.slice(8)) })
    return { text: fr ? `Il vous reste ${fmt(Math.max(0, safe.left))} ce mois-ci, soit ${fmt(safe.daily)} par jour.` : `You have ${fmt(Math.max(0, safe.left))} left this month, or ${fmt(safe.daily)} a day.` }
  }
  if (/revenu|income|gagne|earn|salaire|salary/.test(q)) {
    const sum = fmt(total(txs.filter((t) => t.type === "income")))
    return { text: fr ? `Revenus enregistrés ce mois-ci : ${sum}.` : `Income recorded this month: ${sum}.` }
  }
  if (/depens|spent|spend|total|combien|how much/.test(q)) {
    const cat = categories.find((c) => c.type !== "income" && q.includes(plain(c.name)))
    const sum = fmt(total(cat ? spent.filter((t) => t.categoryId === cat.id) : spent))
    const label = cat ? ` (${cat.name})` : ""
    return { text: fr ? `Dépenses du mois${label} : ${sum}.` : `Spent this month${label}: ${sum}.` }
  }
  return { text: fr ? "Je peux répondre à : « combien me reste-t-il ? », « combien ai-je dépensé ? », « mes revenus », ou enregistrer « transport 5000 hier »." : "Try: “how much is left?”, “how much did I spend?”, “my income”, or record “transport 5 yesterday”." }
}
