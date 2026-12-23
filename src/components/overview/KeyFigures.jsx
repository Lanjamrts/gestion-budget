/** Thin key-figures strip with 56x20 sparklines and month-over-month deltas. */
import { useMemo } from "react"
import { filterByPeriod, summarize, projectedMonthSpend } from "../../lib/stats.js"
import { shiftMonthKey, daysInMonthKey } from "../../lib/dates.js"
import { money, number, t } from "../../lib/i18n.js"
import Ticker from "../Ticker.jsx"

function Sparkline({ values, color }) {
  const max = Math.max(1, ...values)
  const min = Math.min(...values, 0)
  const points = values.map((value, index) =>
    `${(index / Math.max(1, values.length - 1)) * 56},${18 - ((value - min) / Math.max(1, max - min)) * 16}`
  ).join(" ")
  return (
    <svg width="56" height="20" viewBox="0 0 56 20" role="img" aria-label={t("a11y.sparkline")}>
      <polyline fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  )
}

/**
 * @param {{transactions: Array<object>, month: string, river: object, day: number, currency: string, locale: "fr"|"en"}} props
 */
export default function KeyFigures({ transactions, month, river, day, currency, locale }) {
  const figures = useMemo(() => {
    const current = river.days[day - 1] || { cumIncome: 0, cumExpense: 0 }
    const prevMonth = shiftMonthKey(month, -1) || month
    const prevDay = Math.min(day, daysInMonthKey(prevMonth) || 30)
    const prevDate = `${prevMonth}-${String(prevDay).padStart(2, "0")}`
    const prevTx = filterByPeriod(transactions, { kind: "month", key: prevMonth })
      .filter((tx) => tx.date <= prevDate)
    const prev = summarize(prevTx)
    const rate = current.cumIncome > 0 ? Math.round(((current.cumIncome - current.cumExpense) / current.cumIncome) * 100) : 0
    const prevRate = prev.income > 0 ? Math.round(((prev.income - prev.expense) / prev.income) * 100) : 0
    const projected = projectedMonthSpend(current.cumExpense, day, river.daysInMonth)
    const prevProjected = projectedMonthSpend(prev.expense, prevDay, daysInMonthKey(prevMonth) || 30)
    const sparkIncome = river.days.map((entry) => entry.cumIncome)
    const sparkExpense = river.days.map((entry) => entry.cumExpense)
    const sparkRate = river.days.map((entry) => entry.cumIncome > 0 ? (entry.cumIncome - entry.cumExpense) / 100 : 0)
    const sparkProjected = river.days.map((entry) => (entry.cumExpense / Math.max(1, entry.day)) * river.daysInMonth)
    return [
      { key: "summary.income", minor: current.cumIncome, value: money(current.cumIncome, currency, locale), delta: current.cumIncome - prev.income, kind: "money", values: sparkIncome, color: "var(--positive)" },
      { key: "summary.expense", minor: current.cumExpense, value: money(current.cumExpense, currency, locale), delta: current.cumExpense - prev.expense, kind: "money", values: sparkExpense, color: "var(--ink-2)" },
      { key: "summary.savingsRate", value: `${number(rate, 0, locale)}\u202F%`, delta: rate - prevRate, kind: "points", values: sparkRate, color: "var(--positive)" },
      { key: "summary.projected", minor: projected, value: money(projected, currency, locale), delta: projected - prevProjected, kind: "money", values: sparkProjected, color: "var(--brass-text)" },
    ].map((figure) => ({ ...figure, comparable: prevTx.length > 0 }))
  }, [transactions, month, river, day, currency, locale])

  return (
    <div className="key-figures">
      {figures.map((figure) => {
        const spending = figure.key === "summary.expense" || figure.key === "summary.projected"
        const good = spending ? -figure.delta : figure.delta
        const tone = good > 0 ? "is-up" : good < 0 ? "is-down" : ""
        const deltaText = figure.kind === "points"
          ? `${figure.delta > 0 ? "+" : figure.delta < 0 ? "−" : ""}${number(Math.abs(figure.delta), 0, locale)} pt`
          : `${figure.delta > 0 ? "+" : figure.delta < 0 ? "−" : ""}${money(Math.abs(figure.delta), currency, locale)}`
        return (
          <div className="key-figure" key={figure.key}>
            <span className="micro-label">{t(figure.key, {}, locale)}</span>
            <div className="key-figure__row">
              <strong className="key-figure__value">{figure.kind === "money" ? <Ticker minor={figure.minor} currency={currency} locale={locale} /> : figure.value}</strong>
              <Sparkline values={figure.values} color={figure.color} />
            </div>
            {figure.comparable && <span className={`key-figure__delta ${tone}`}>{deltaText} · {t("keyFigures.vsLast", {}, locale)}</span>}
          </div>
        )
      })}
    </div>
  )
}
