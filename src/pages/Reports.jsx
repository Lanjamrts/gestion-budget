/** Reports: hand-built SVG charts for 12-month history, savings, categories and heat. */
import { useMemo, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriod } from "../store/periodStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { money, number, monthLabel } from "../lib/i18n.js"
import {
  history, categoryBreakdownForPeriod, dailyHeatmap, topExpenses, averageDailySpend,
  biggestCategoryChange, cumulativeSavings, categoryEvolution,
} from "../lib/stats.js"
import { shiftMonthKey, daysBetween, parseISODate, toISODate, formatShortMonthLabel } from "../lib/dates.js"
import { usePeriodTransactions } from "../hooks/useScoped.js"
import { SegmentedControl } from "../ui/SegmentedControl.jsx"
import { EmptyState } from "../ui/EmptyState.jsx"
import MonthHeatmap from "../components/MonthHeatmap.jsx"
import MonthHistoryChart from "../components/reports/MonthHistoryChart.jsx"
import SavingsChart from "../components/reports/SavingsChart.jsx"
import CategoryMultiples from "../components/reports/CategoryMultiples.jsx"

function ChartTableToggle({ view, setView, t }) {
  return <SegmentedControl
    options={[{ value: "chart", label: t("common.chartView") }, { value: "table", label: t("common.tableView") }]}
    value={view} onChange={setView} label={t("common.filter")} />
}

function previousPeriod(period) {
  if (!period) return null
  if (period.kind === "month") return { kind: "month", key: shiftMonthKey(period.key, -1) }
  if (period.kind === "months") {
    return { kind: "months", keys: period.keys.map((key) => shiftMonthKey(key, -period.keys.length)).filter(Boolean) }
  }
  if (period.kind === "year") return { kind: "year", year: period.year - 1 }
  if (period.kind === "range") {
    const span = daysBetween(period.start, period.end)
    const startDate = parseISODate(period.start)
    if (!startDate) return null
    startDate.setDate(startDate.getDate() - 1)
    const end = toISODate(startDate)
    const previousStart = parseISODate(end)
    if (!previousStart) return null
    previousStart.setDate(previousStart.getDate() - span)
    const start = toISODate(previousStart)
    return start && end ? { kind: "range", start, end } : null
  }
  return null
}

export default function Reports() {
  const { data } = useBudgetStore()
  const { state, period } = usePeriod()
  const scoped = usePeriodTransactions()
  const t = useT()
  const currency = data.settings.currency
  const locale = data.settings.locale
  const [historyView, setHistoryView] = useState("chart")
  const [savingsView, setSavingsView] = useState("chart")
  const [evolutionView, setEvolutionView] = useState("chart")
  const [breakdownView, setBreakdownView] = useState("chart")
  const [active, setActive] = useState(11)

  const monthly = useMemo(() => history(data.transactions, { months: 12, endKey: state.month }), [data.transactions, state.month])
  const safeActive = Math.min(Math.max(0, active), Math.max(0, monthly.length - 1))
  const activeMonth = monthly[safeActive]?.key || state.month
  const savings = useMemo(() => cumulativeSavings(monthly), [monthly])
  const evolution = useMemo(
    () => categoryEvolution(data.transactions, { months: 12, endKey: state.month, count: 6 }),
    [data.transactions, state.month]
  )
  const breakdown = useMemo(
    () => categoryBreakdownForPeriod(data.transactions, period, previousPeriod(period), data.categories),
    [data.transactions, period, data.categories]
  )
  const heat = useMemo(() => dailyHeatmap(data.transactions, activeMonth), [data.transactions, activeMonth])
  const top = useMemo(() => topExpenses(scoped, 5), [scoped])
  const average = useMemo(() => averageDailySpend(data.transactions, period), [data.transactions, period])
  const biggest = biggestCategoryChange(breakdown)
  const hasData = data.transactions.length > 0

  if (!hasData) return <EmptyState title={t("reports.empty")} hint={t("empty.reports")} />

  const category = (id) => data.categories.find((item) => item.id === id)
  const catName = (id) => {
    const item = category(id)
    return item ? (t(item.nameKey || item.name) || item.name) : id
  }
  const monthKeys = monthly.map((row) => row.key)
  const shortMonth = (key) => formatShortMonthLabel(key, locale === "en" ? "en-US" : "fr-FR")

  return (
    <div className="quiet-page reports">
      <header className="quiet-page__head">
        <p className="micro-label">{monthLabel(state.month)}</p>
        <h1 className="page-title">{t("reports.title")}</h1>
      </header>

      <section className="quiet-section">
        <div className="quiet-section__head">
          <h2 className="panel-title">{t("reports.incomeVsExpense")} · {t("reports.netSavings")}</h2>
          <ChartTableToggle view={historyView} setView={setHistoryView} t={t} />
        </div>
        {historyView === "chart" ? (
          <MonthHistoryChart rows={monthly} currency={currency} locale={locale} t={t} active={safeActive} onActive={setActive} />
        ) : (
          <table className="data-table">
            <caption className="sr-only">{t("a11y.tableAlternative")}</caption>
            <thead><tr><th>{t("common.date")}</th><th className="numeric">{t("summary.income")}</th><th className="numeric">{t("summary.expense")}</th><th className="numeric">{t("reports.netSavings")}</th></tr></thead>
            <tbody>{monthly.map((row) => (
              <tr key={row.key}>
                <td>{monthLabel(row.key)}</td>
                <td className="numeric">{money(row.income, currency)}</td>
                <td className="numeric">{money(row.expense, currency)}</td>
                <td className="numeric">{money(row.net, currency)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>

      <section className="quiet-section">
        <div className="quiet-section__head">
          <h2 className="panel-title">{t("reports.cumulativeSavings")} · {monthLabel(activeMonth)}</h2>
          <ChartTableToggle view={savingsView} setView={setSavingsView} t={t} />
        </div>
        {savingsView === "chart" ? (
          <SavingsChart points={savings} currency={currency} locale={locale} t={t} active={safeActive} onActive={setActive} />
        ) : (
          <table className="data-table">
            <caption className="sr-only">{t("reports.cumulativeSavings")}</caption>
            <thead><tr><th>{t("common.date")}</th><th className="numeric">{t("reports.cumulativeSavings")}</th></tr></thead>
            <tbody>{savings.map((point) => (
              <tr key={point.key}><td>{monthLabel(point.key)}</td><td className="numeric">{money(point.value, currency)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>

      <section className="quiet-section">
        <div className="quiet-section__head">
          <h2 className="panel-title">{t("reports.categoryEvolution")} · {monthLabel(activeMonth)}</h2>
          <ChartTableToggle view={evolutionView} setView={setEvolutionView} t={t} />
        </div>
        {evolutionView === "chart" ? (
          <CategoryMultiples
            items={evolution}
            keys={monthKeys}
            categories={data.categories}
            currency={currency}
            locale={locale}
            active={safeActive}
            onActive={setActive}
            t={t}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table data-table--compact">
              <caption className="sr-only">{t("reports.categoryEvolution")}</caption>
              <thead><tr><th>{t("common.category")}</th>{monthKeys.map((key) => <th key={key} className="numeric">{shortMonth(key)}</th>)}</tr></thead>
              <tbody>{evolution.map((item) => (
                <tr key={item.categoryId}>
                  <td>{catName(item.categoryId)}</td>
                  {item.values.map((value, index) => <td key={monthKeys[index]} className="numeric">{money(value, currency)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="quiet-section">
        <div className="quiet-section__head">
          <h2 className="panel-title">{t("reports.breakdown")} · {monthLabel(state.month)}</h2>
          <ChartTableToggle view={breakdownView} setView={setBreakdownView} t={t} />
        </div>
        {breakdown.length === 0 ? <p className="prose muted">{t("reports.empty")}</p> : breakdownView === "chart" ? (
          <ol className="breakdown-ranked">
            {breakdown.map((row) => {
              const item = category(row.categoryId)
              return (
                <li key={row.categoryId} className="ranked-row">
                  <span className="ranked-row__name">
                    <span className="ranked-row__dot" style={{ background: item?.color || "var(--ink-3)" }} aria-hidden="true" />
                    {catName(row.categoryId)}
                  </span>
                  <span className="ranked-row__track" aria-hidden="true">
                    <span style={{ width: `${Math.max(1, row.percent)}%`, background: item?.color || "var(--ink-3)" }} />
                  </span>
                  <span className="ranked-row__amount numeric">{money(row.amount, currency)}</span>
                  <span className="ranked-row__pct numeric">{`${number(row.percent)}\u202F%`}</span>
                </li>
              )
            })}
          </ol>
        ) : (
          <table className="data-table">
            <caption className="sr-only">{t("a11y.tableAlternative")}</caption>
            <thead><tr><th>{t("common.category")}</th><th className="numeric">{t("common.amount")}</th><th className="numeric">%</th><th className="numeric">{t("summary.vsPrevious")}</th></tr></thead>
            <tbody>{breakdown.map((row) => (
              <tr key={row.categoryId}>
                <td><span className="legend-dot" style={{ background: category(row.categoryId)?.color }} aria-hidden="true" />{catName(row.categoryId)}</td>
                <td className="numeric">{money(row.amount, currency)}</td>
                <td className="numeric">{`${number(row.percent)}\u202F%`}</td>
                <td className={`numeric ${row.delta > 0 ? "text-expense" : row.delta < 0 ? "text-income" : ""}`}>
                  {row.delta > 0 ? "+" : ""}{`${number(row.deltaPercent)}\u202F%`}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>

      <section className="quiet-section report-heatmap">
        <div className="quiet-section__head">
          <h2 className="panel-title">{t("reports.dailySpend")} · {monthLabel(activeMonth)}</h2>
        </div>
        <MonthHeatmap
          month={activeMonth}
          days={heat}
          currency={currency}
          locale={locale}
          firstDayOfWeek={data.settings.firstDayOfWeek}
        />
      </section>

      <section className="report-highlights">
        <div className="quiet-section">
          <h2 className="panel-title">{t("reports.top5")}</h2>
          <ol className="report-list">
            {top.map((tx) => (
              <li key={tx.id}><span>{tx.note || catName(tx.categoryId)}</span><span className="numeric">{money(tx.amount, currency)}</span></li>
            ))}
          </ol>
        </div>
        <div className="quiet-section">
          <h2 className="panel-title">{t("summary.averageDaily")}</h2>
          <p className="report-big">{money(average, currency)}</p>
        </div>
        <div className="quiet-section">
          <h2 className="panel-title">{t("reports.biggestChange")}</h2>
          {biggest ? (
            <p className="report-big">{catName(biggest.categoryId)}<br />
              <span className={biggest.delta > 0 ? "text-expense" : "text-income"}>
                {biggest.delta > 0 ? "+" : ""}{`${number(biggest.deltaPercent)}\u202F%`}
              </span>
            </p>
          ) : <p className="prose muted">{t("reports.empty")}</p>}
        </div>
      </section>
    </div>
  )
}
