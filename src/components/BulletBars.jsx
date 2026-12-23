/** Ranked horizontal bullet bars: spend, budget limit tick, projected ghost. */
import { useMemo } from "react"
import { budgetStatus } from "../lib/stats.js"
import { resolveCategoryColor } from "../lib/schema.js"
import { money, t } from "../lib/i18n.js"
import { Icon } from "../ui/Icon.jsx"

const STATE_ICON = { under: "check", warning: "triangleAlert", reached: "target", over: "arrowUp", "no-limit": "minus" }
const STATE_LABEL = { under: "budget.under", warning: "budget.warning", reached: "budget.reached", over: "budget.over", "no-limit": "budget.noLimit" }

/**
 * @param {{categories: Array<object>, totals: Record<string, number>, budgets: object, month: string, currency: string, locale: "fr"|"en", theme?: "light"|"dark", maxRows?: number, projection?: number}} props
 */
export default function BulletBars({
  categories, totals, budgets, month, currency, locale, theme = "light", maxRows = 6, projection = 0,
}) {
  const rows = useMemo(() => {
    const monthLimits = budgets?.byMonth?.[month] || {}
    return categories
      .filter((category) => category.type === "expense")
      .map((category) => {
        const spent = totals[category.id] || 0
        const limit = monthLimits[category.id] ?? budgets?.defaults?.[category.id] ?? null
        return { category, spent, limit, status: budgetStatus(spent, limit) }
      })
      .filter((row) => row.spent > 0 || (row.limit && row.limit > 0))
      .sort((a, b) => b.spent - a.spent)
      .slice(0, maxRows)
  }, [categories, totals, budgets, month, maxRows])

  if (!rows.length) {
    return (
      <div className="empty-chart">
        <p className="prose">{t("empty.chart", {}, locale)}</p>
        <p className="prose muted">{t("empty.chartHint", {}, locale)}</p>
      </div>
    )
  }

  return (
    <ul className="bullet-bars">
      {rows.map(({ category, spent, limit, status }) => {
        const scale = Math.max(spent, limit || 0, projection || 0, 1)
        const color = resolveCategoryColor(category.color, theme)
        const label = t(category.nameKey || category.name, {}, locale) || category.name
        const stateLabel = status.state === "over"
          ? t(STATE_LABEL[status.state], { amount: money(status.over, currency, locale) }, locale)
          : t(STATE_LABEL[status.state], {}, locale)
        return (
          <li key={category.id} className="bullet-row">
            <div className="bullet-row__head">
              <span className="bullet-row__name">
                <Icon name={category.icon || "package"} size={16} />
                <span>{label}</span>
              </span>
              <span className="bullet-row__numbers">
                <strong>{money(spent, currency, locale)}</strong>
                {limit ? <span className="muted"> / {money(limit, currency, locale)}</span> : null}
              </span>
            </div>
            <div className="bullet-row__track" role="img" aria-label={`${label}: ${money(spent, currency, locale)}`}>
              {projection > 0 && (
                <span className="bullet-row__ghost" style={{ width: `${Math.min(100, (projection / scale) * 100)}%` }} />
              )}
              <span className="bullet-row__fill" style={{ width: `${Math.min(100, (spent / scale) * 100)}%`, background: color }} />
              {limit && (
                <span className="bullet-row__tick" style={{ left: `${Math.min(100, (limit / scale) * 100)}%` }} />
              )}
            </div>
            <span className={`bullet-row__state bullet-row__state--${status.state}`}>
              <Icon name={STATE_ICON[status.state] || "minus"} size={13} />
              {stateLabel}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
