/** Overview: safe-to-spend hero, month river, key figures, bento and insights. */
import { useMemo, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriod } from "../store/periodStore.jsx"
import { useNav } from "../store/navStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { byCategory, projectedMonthSpend } from "../lib/stats.js"
import { monthKey, todayLocal, daysInMonthKey } from "../lib/dates.js"
import { monthRiver } from "../lib/monthRiver.js"
import { safeToSpend } from "../lib/safeToSpend.js"
import { monthInsights } from "../lib/insights.js"
import { formatSigned } from "../lib/money.js"
import { t as translate, money, date, date as formatDate } from "../lib/i18n.js"
import MonthRiver from "../components/MonthRiver.jsx"
import BulletBars from "../components/BulletBars.jsx"
import SafeToSpendBlock from "../components/overview/SafeToSpendBlock.jsx"
import KeyFigures from "../components/overview/KeyFigures.jsx"
import ComingUp from "../components/overview/ComingUp.jsx"
import ThisMonthInWords from "../components/overview/ThisMonthInWords.jsx"
import { Icon } from "../ui/Icon.jsx"
import PlanCalculator from "../components/PlanCalculator.jsx"
import { applyPlan } from "../lib/plan.js"

export default function Overview({ openForm }) {
  const { data, actions } = useBudgetStore()
  const { state: periodState } = usePeriod()
  const { navigate } = useNav()
  const t = useT()
  const locale = data.settings.locale
  const currency = data.settings.currency
  const month = periodState.month
  const today = todayLocal()
  const daysInMonth = daysInMonthKey(month) || 30
  const initialDay = month === monthKey(today) ? Number(today.slice(8, 10)) : daysInMonth
  const [scrub, setScrub] = useState(null)
  const day = scrub && scrub.month === month ? scrub.day : initialDay
  const setDay = (value) => setScrub({ month, day: value })
  const [table, setTable] = useState(false)

  const river = useMemo(
    () => monthRiver({ transactions: data.transactions, budgets: data.budgets, month }),
    [data.transactions, data.budgets, month]
  )
  const safe = useMemo(
    () => safeToSpend({
      transactions: data.transactions,
      budgets: data.budgets,
      recurring: data.recurring,
      accounts: data.accounts,
      month,
      asOfDay: day,
    }),
    [data.transactions, data.budgets, data.recurring, data.accounts, month, day]
  )
  const monthTx = useMemo(
    () => data.transactions.filter((tx) => tx.date.startsWith(month) && tx.date <= `${month}-${String(day).padStart(2, "0")}`),
    [data.transactions, month, day]
  )
  const totals = useMemo(() => byCategory(monthTx, "expense"), [monthTx])
  const insights = useMemo(
    () => monthInsights({ transactions: data.transactions, categories: data.categories, month, currency, locale }),
    [data.transactions, data.categories, month, currency, locale]
  )
  const recent = useMemo(
    () => [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [data.transactions]
  )
  const projected = projectedMonthSpend(safe.spent, day, daysInMonth)

  if (data.transactions.length === 0 && data.recurring.length === 0) {
    return (
      <div className="start">
        <h1 className="start__title">{t("lp.startTitle")}</h1>
        <p className="start__lead">{t("lp.startLead")}</p>
        <PlanCalculator locale={locale} currency={currency} onSubmit={(input) => actions.hydrate(applyPlan(data, input))} />
        <div className="start__alt">
          <button type="button" className="text-action" onClick={openForm}>{t("lp.startManual")}</button>
          <button type="button" className="text-action" onClick={() => navigate("settings")}>{t("lp.startImport")}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="overview-quiet">
      <div className="overview-quiet__hero">
        <SafeToSpendBlock safe={safe} currency={currency} locale={locale} />
        <div className="overview-quiet__river">
          <div className="overview-quiet__river-head">
            <span className="micro-label">{t("overview.river", {}, locale)}</span>
            <button type="button" className="text-action" onClick={() => setTable((value) => !value)}>
              {t(table ? "common.chartView" : "a11y.tableAlternative", {}, locale)}
            </button>
          </div>
          {table ? (
            <table className="data-table data-table--compact">
              <caption className="sr-only">{t("overview.river", {}, locale)}</caption>
              <thead><tr><th>{t("common.date")}</th><th>{t("river.spent")}</th><th>{t("river.income")}</th></tr></thead>
              <tbody>
                {river.days.filter((entry) => entry.day === day).map((entry) => (
                  <tr key={entry.date}><td>{formatDate(entry.date)}</td><td className="numeric">{money(entry.cumExpense, currency, locale)}</td><td className="numeric">{money(entry.cumIncome, currency, locale)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : (
            <MonthRiver series={river} currency={currency} locale={locale} day={day} onScrub={setDay} />
          )}
        </div>
      </div>

      <KeyFigures transactions={data.transactions} month={month} river={river} day={day} currency={currency} locale={locale} />

      <div className="overview-quiet__bento">
        <section className="quiet-section">
          <div className="quiet-section__head">
            <h2 className="panel-title">{t("overview.whereItGoes", {}, locale)}</h2>
            <span className="micro-label">{t("budget.projected", { amount: money(projected, currency, locale) }, locale)}</span>
          </div>
          <BulletBars
            categories={data.categories}
            totals={totals}
            budgets={data.budgets}
            month={month}
            currency={currency}
            locale={locale}
            theme={data.settings.theme === "dark" ? "dark" : "light"}
            projection={projected}
            maxRows={7}
          />
        </section>
        <section className="quiet-section quiet-section--aside">
          <ComingUp recurring={data.recurring} goals={data.goals} today={today} currency={currency} locale={locale} />
        </section>
      </div>

      <div className="overview-quiet__bottom">
        <section className="quiet-section">
          <div className="quiet-section__head">
            <h2 className="panel-title">{t("overview.recent", {}, locale)}</h2>
            <button type="button" className="text-action" onClick={() => navigate("transactions")}>
              {t("overview.viewAll", {}, locale)} <Icon name="arrowRight" size={14} />
            </button>
          </div>
          <ul className="recent-list">
            {recent.map((tx) => {
              const category = data.categories.find((item) => item.id === tx.categoryId) || {}
              return (
                <li key={tx.id} className="recent-row">
                  <span className="recent-row__icon"><Icon name={category.icon || "package"} size={16} /></span>
                  <span className="recent-row__body">
                    <strong>{tx.note || translate(category.nameKey || category.name, {}, locale) || category.name}</strong>
                    <span className="muted">{date(tx.date, { day: "numeric", month: "short" }, locale)} · {translate(category.nameKey || category.name, {}, locale) || category.name}</span>
                  </span>
                  <span className={`recent-row__amount numeric ${tx.type === "income" ? "is-positive" : ""}`}>
                    {formatSigned(tx.amount, tx.type, currency, locale === "fr" ? "fr-FR" : "en-GB", tx.transferDirection)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
        <ThisMonthInWords sentences={insights} />
      </div>
    </div>
  )
}
