/** Seven-column month heatmap with four intensity levels and a table fallback. */
import { useMemo, useState } from "react"
import { monthCalendarDays, todayLocal } from "../lib/dates.js"
import { date, money, t } from "../lib/i18n.js"

const WEEKDAYS = {
  fr: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
}

/**
 * @param {{month: string, days: Array<{date: string, amount: number}>, currency: string, locale: "fr"|"en", firstDayOfWeek?: number, today?: string}} props
 */
export default function MonthHeatmap({
  month, days, currency, locale, firstDayOfWeek = 1, today = todayLocal(),
}) {
  const [asTable, setAsTable] = useState(false)
  const amounts = useMemo(() => new Map(days.map((day) => [day.date, day.amount])), [days])
  const max = useMemo(() => Math.max(0, ...days.map((day) => day.amount)), [days])
  const slots = useMemo(() => monthCalendarDays(month, firstDayOfWeek), [month, firstDayOfWeek])
  const weekdays = Array.from({ length: 7 }, (_, index) => WEEKDAYS[locale][(firstDayOfWeek + index) % 7])
  const level = (amount) => amount <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((amount / max) * 4))
  const activeDays = days.filter((day) => day.amount > 0)

  return (
    <div className="heatmap">
      <div className="heatmap__head">
        <span className="micro-label">{t("card.calendar", {}, locale)}</span>
        <button type="button" className="text-action" onClick={() => setAsTable((value) => !value)}>
          {t(asTable ? "common.chartView" : "a11y.tableAlternative", {}, locale)}
        </button>
      </div>
      {asTable ? (
        <table className="data-table data-table--compact">
          <caption className="sr-only">{t("card.calendar", {}, locale)}</caption>
          <thead><tr><th>{t("common.date", {}, locale)}</th><th>{t("river.spent", {}, locale)}</th></tr></thead>
          <tbody>
            {activeDays.map((day) => (
              <tr key={day.date}><td>{date(day.date, undefined, locale)}</td><td className="numeric">{money(day.amount, currency, locale)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <p className="sr-only">
            {t("heatmap.summary", { count: activeDays.length, total: money(activeDays.reduce((sum, day) => sum + day.amount, 0), currency, locale) }, locale)}
          </p>
          <div>
          <div className="heatmap__weekdays" aria-hidden="true">
            {weekdays.map((label, index) => <span key={index}>{label}</span>)}
          </div>
          <div className="heatmap__grid">
            {slots.map((iso, index) => {
              if (!iso) return <span key={`blank-${index}`} className="heatmap__blank" aria-hidden="true" />
              const amount = amounts.get(iso) || 0
              const text = `${date(iso, undefined, locale)} · ${money(amount, currency, locale)}${iso === today ? ` · ${t("common.today", {}, locale)}` : ""}`
              return (
                <button
                  type="button"
                  key={iso}
                  className={`heatmap__cell heatmap__level--${level(amount)} ${iso === today ? "is-today" : ""}`}
                  aria-label={text}
                  data-tooltip={text}
                >
                  <span aria-hidden="true">{Number(iso.slice(8, 10))}</span>
                </button>
              )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
