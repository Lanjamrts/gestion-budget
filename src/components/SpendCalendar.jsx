/** Month calendar heatmap of daily spending with keyboard-focus tooltips. */
import { useMemo } from "react"
import { useLocale, useT } from "../store/I18nContext.jsx"
import { money, date, intlLocale, monthLabel } from "../lib/i18n.js"
import { monthCalendarDays, todayLocal } from "../lib/dates.js"

function weekdayLabels(locale, firstDayOfWeek) {
  const formatter = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short" })
  return Array.from({ length: 7 }, (_, index) => {
    const weekday = (firstDayOfWeek + index) % 7
    return formatter.format(new Date(2024, 0, 7 + weekday))
  })
}

function heatLevel(amount, max) {
  if (!(amount > 0) || !(max > 0)) return 0
  const ratio = amount / max
  if (ratio <= 0.25) return 1
  if (ratio <= 0.5) return 2
  if (ratio <= 0.75) return 3
  return 4
}

export function SpendCalendar({ month, days, currency, firstDayOfWeek = 1, today = todayLocal() }) {
  const t = useT()
  const locale = useLocale()
  const amounts = useMemo(() => new Map(days.map((day) => [day.date, day.amount])), [days])
  const max = useMemo(() => Math.max(0, ...days.map((day) => day.amount)), [days])
  const slots = useMemo(() => monthCalendarDays(month, firstDayOfWeek), [month, firstDayOfWeek])
  const weekdays = useMemo(() => weekdayLabels(locale, firstDayOfWeek), [locale, firstDayOfWeek])

  return (
    <div className="heat-calendar" role="group" aria-label={`${t("reports.dailySpend")} — ${monthLabel(month)}`}>
      <div className="heat-calendar__weekdays" aria-hidden="true">
        {weekdays.map((label, index) => <span key={index}>{label}</span>)}
      </div>
      <div className="heat-calendar__grid">
        {slots.map((iso, index) => {
          if (!iso) return <span key={`blank-${index}`} className="heat-calendar__blank" aria-hidden="true" />
          const amount = amounts.get(iso) || 0
          const level = heatLevel(amount, max)
          const isToday = iso === today
          const dayNumber = Number(iso.slice(8, 10))
          const label = `${date(iso)}: ${money(amount, currency)}${isToday ? `, ${t("common.today")}` : ""}`
          return (
            <button
              type="button"
              key={iso}
              className={`heat-calendar__day heat-calendar__level--${level} ${isToday ? "is-today" : ""}`}
              aria-label={label}
            >
              <span className="heat-calendar__number" aria-hidden="true">{dayNumber}</span>
              <span className="heat-calendar__tooltip" aria-hidden="true">{date(iso)} · {money(amount, currency)}</span>
            </button>
          )
        })}
      </div>
      <div className="heat-calendar__legend" role="group" aria-label={t("reports.heatLegend")}>
        <span>{t("reports.less")}</span>
        {[1, 2, 3, 4].map((level) => (
          <span key={level} className={`heat-calendar__swatch heat-calendar__level--${level}`} aria-hidden="true" />
        ))}
        <span>{t("reports.more")}</span>
      </div>
    </div>
  )
}

export default SpendCalendar
