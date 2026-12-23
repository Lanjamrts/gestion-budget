/** Per-category and total budgets with inline limits and three explicit states. */
import { useEffect, useMemo, useRef, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriod } from "../store/periodStore.jsx"
import { useLocale, useT } from "../store/I18nContext.jsx"
import { budgetStatus, byCategory, projectedMonthSpend, filterByPeriod } from "../lib/stats.js"
import { shiftMonthKey, daysInMonthKey, todayLocal } from "../lib/dates.js"
import { toMinor, fromMinor } from "../lib/money.js"
import { money } from "../lib/i18n.js"
import { ProgressBar } from "../ui/ProgressBar.jsx"
import { Icon } from "../ui/Icon.jsx"
import { Button } from "../ui/Button.jsx"
import Ticker from "./Ticker.jsx"

const STATE_ICON = { under: "check", warning: "triangleAlert", reached: "target", over: "arrowUp", "no-limit": "minus" }
const STATE_LABEL = { under: "budget.under", warning: "budget.warning", reached: "budget.reached", over: "budget.over", "no-limit": "budget.noLimit" }

function LimitEditor({ value, currency, onSave, onCancel, label }) {
  const [raw, setRaw] = useState(value === null ? "" : String(fromMinor(value, currency)))
  const inputRef = useRef(null)
  useEffect(() => { inputRef.current?.focus() }, [])
  return (
    <span className="limit-editor">
      <input
        ref={inputRef}
        className="limit-editor__input"
        value={raw}
        aria-label={label}
        onChange={(event) => setRaw(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            const minor = raw.trim() === "" ? null : toMinor(raw, currency)
            onSave(Number.isSafeInteger(minor) && minor >= 0 ? minor : null)
          }
          if (event.key === "Escape") onCancel()
        }}
        onBlur={() => {
          const minor = raw.trim() === "" ? null : toMinor(raw, currency)
          onSave(Number.isSafeInteger(minor) && minor >= 0 ? minor : null)
        }}
      />
    </span>
  )
}

export default function BudgetProgress() {
  const { data, actions } = useBudgetStore()
  const { state: periodState } = usePeriod()
  const t = useT()
  const locale = useLocale()
  const currency = data.settings.currency
  const month = periodState.month
  const prevMonth = shiftMonthKey(month, -1) || month
  const totals = useMemo(
    () => byCategory(filterByPeriod(data.transactions, { kind: "month", key: month }), "expense"),
    [data.transactions, month]
  )
  const [editing, setEditing] = useState(null)

  const bars = useMemo(() => data.categories
    .filter((category) => category.type === "expense")
    .map((category) => {
      const spent = totals[category.id] || 0
      const limit = data.budgets.byMonth[month]?.[category.id] ?? data.budgets.defaults[category.id] ?? null
      return { category, spent, limit }
    }), [data.categories, data.budgets, month, totals])

  const totalSpent = Object.values(totals).reduce((sum, value) => sum + value, 0)
  const totalLimit = data.budgets.total.byMonth[month] ?? data.budgets.total.default
  const hasTotalLimit = typeof totalLimit === "number" && totalLimit > 0
  const totalStatus = budgetStatus(totalSpent, totalLimit)
  const projected = projectedMonthSpend(totalSpent, Math.max(1, Number(todayLocal().slice(8, 10))), daysInMonthKey(month) || 30)

  return (
    <section className="panel">
      <div className="panel__head">
        <h2 className="panel__title">{t("budget.title")}</h2>
        <Button variant="ghost" size="sm" onClick={() => actions.copyBudgets(prevMonth, month)}>
          <Icon name="copy" size={14} /> {t("budget.copyLastMonth")}
        </Button>
      </div>
      <div className="budget-total">
        <div className="budget-total__head">
          <span className="budget-total__label">{t("budget.total")}</span>
          <span className="budget-total__projected">{t("budget.projected", { amount: money(projected, currency) })}</span>
        </div>
        <div className="budget-total__row">
          <Ticker minor={totalSpent} currency={currency} locale={locale} className="budget-total__value" />
          {editing === "total" ? (
            <LimitEditor
              value={totalLimit ?? null}
              currency={currency}
              label={t("budget.total")}
              onSave={(value) => { actions.setTotalBudget(value, null); setEditing(null) }}
              onCancel={() => setEditing(null)}
            />
          ) : hasTotalLimit ? (
            <button
              type="button"
              className="budget-total__limit"
              aria-label={t("budget.editTotalLimit")}
              onClick={() => setEditing("total")}
            >
              <span>/ {money(totalLimit, currency)}</span>
              <Icon name="pencil" size={12} />
            </button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setEditing("total")}>
              <Icon name="pencil" size={13} /> {t("budget.setTotal")}
            </Button>
          )}
        </div>
        {hasTotalLimit && (
          <div className="budget-total__progress">
            <div className="budget-total__bar">
              <ProgressBar
                value={totalSpent}
                max={totalLimit}
                state={totalStatus.state}
                label={t("budget.totalProgress")}
              />
            </div>
            <span className={`budget-total__state budget-total__state--${totalStatus.state}`}>
              <Icon name={STATE_ICON[totalStatus.state]} size={13} />
              {totalStatus.state === "over"
                ? t("budget.over", { amount: money(totalStatus.over, currency) })
                : totalStatus.state === "reached"
                  ? t("budget.reached")
                  : t("budget.remaining", { amount: money(totalStatus.remaining, currency) })}
            </span>
          </div>
        )}
      </div>
      <ul className="budget-list">
        {bars.map(({ category, spent, limit }) => {
          const status = budgetStatus(spent, limit)
          const barState = status.state
          const label = STATE_LABEL[barState]
          const isEditing = editing === category.id
          return (
            <li key={category.id} className={`budget-row budget-row--${barState}`}>
              <span className="budget-row__dot" style={{ background: category.color }} aria-hidden="true" />
              <span className="budget-row__name">{t(category.nameKey || category.name) || category.name}</span>
              <div className="budget-row__bar">
                <ProgressBar
                  value={spent}
                  max={limit ?? Math.max(spent, 1)}
                  state={barState}
                  label={`${t(category.nameKey || category.name) || category.name}: ${t("a11y.progress")}`}
                />
              </div>
              <span className="budget-row__numbers">
                <span className="numeric">{money(spent, currency)}</span>
                {isEditing ? (
                  <LimitEditor
                    value={limit}
                    currency={currency}
                    label={t("budget.editLimit")}
                    onSave={(value) => { actions.setBudget(category.id, value, null); setEditing(null) }}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <button type="button" className="budget-row__limit" onClick={() => setEditing(category.id)}>
                    {limit === null ? t("budget.noLimit") : money(limit, currency)} <Icon name="pencil" size={11} />
                  </button>
                )}
              </span>
              <span className={`budget-row__state budget-row__state--${barState}`}>
                <Icon name={STATE_ICON[barState]} size={13} />
                {barState === "over"
                  ? t(label, { amount: money(status.over, currency) })
                  : t(label)}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
