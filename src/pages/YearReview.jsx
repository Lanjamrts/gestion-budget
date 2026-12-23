/** Full-screen six-slide year in review with keyboard, swipe and print support. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { byCategory, filterByPeriod, summarize } from "../lib/stats.js"
import { Icon } from "../ui/Icon.jsx"
import { money } from "../lib/i18n.js"

const AUTO_MS = 6000

export default function YearReview({ onClose }) {
  const { data } = useBudgetStore()
  const t = useT()
  const locale = data.settings.locale
  const currency = data.settings.currency
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = useRef(null)

  const year = useMemo(() => {
    const dates = data.transactions.map((tx) => tx.date).sort()
    return dates.length ? Number(dates[dates.length - 1].slice(0, 4)) : new Date().getFullYear()
  }, [data.transactions])

  const stats = useMemo(() => {
    const period = { kind: "year", year }
    const tx = filterByPeriod(data.transactions, period)
    const totals = summarize(tx)
    const cats = byCategory(tx, "expense")
    const top = Object.entries(cats).sort((a, b) => b[1] - a[1])[0]
    const monthly = Array.from({ length: 12 }, (_, month) => {
      const key = `${year}-${String(month + 1).padStart(2, "0")}`
      const sum = summarize(filterByPeriod(data.transactions, { kind: "month", key }))
      return { key, ...sum }
    }).filter((entry) => entry.income || entry.expense)
    const best = [...monthly].sort((a, b) => b.balance - a.balance)[0]
    const worst = [...monthly].sort((a, b) => a.balance - b.balance)[0]
    const expenseDays = new Set(tx.filter((entry) => entry.type === "expense").map((entry) => entry.date))
    const calendarDays = Array.from({ length: 365 }, (_, day) => {
      const date = new Date(year, 0, 1 + day)
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    })
    let streak = 0
    let longest = 0
    for (const day of calendarDays) {
      if (expenseDays.has(day)) { streak = 0; continue }
      streak += 1
      longest = Math.max(longest, streak)
    }
    return {
      totals,
      top,
      best,
      worst,
      longest,
      rate: totals.income > 0 ? Math.round((totals.balance / totals.income) * 100) : 0,
      count: tx.length,
    }
  }, [data.transactions, year])

  const slides = useMemo(() => [
    { label: t("review.slide1"), value: money(stats.totals.expense, currency, locale), sub: t("review.earned", { amount: money(stats.totals.income, currency, locale) }) },
    { label: t("review.slide2"), value: stats.top ? (t(data.categories.find((c) => c.id === stats.top[0])?.nameKey || stats.top[0]) || stats.top[0]) : "—", sub: stats.top ? money(stats.top[1], currency, locale) : t("empty.chart") },
    { label: t("review.slide3"), value: stats.best ? `${stats.best.balance > 0 ? "+" : "−"}${money(Math.abs(stats.best.balance), currency, locale)}` : "—", sub: stats.worst ? `${t("review.worst")} ${money(Math.abs(stats.worst.balance), currency, locale)}` : "" },
    { label: t("review.slide4"), value: `${stats.longest}`, sub: t("review.streakUnit", { count: stats.longest }) },
    { label: t("review.slide5"), value: `${stats.rate}\u202F%`, sub: t("review.transactions", { count: stats.count }) },
    { label: t("review.slide6"), value: `${year}`, sub: t("review.closing") },
  ], [stats, currency, locale, t, data.categories, year])

  const next = useCallback(() => setIndex((value) => Math.min(slides.length - 1, value + 1)), [slides.length])
  const prev = useCallback(() => setIndex((value) => Math.max(0, value - 1)), [])

  useEffect(() => {
    if (paused || index === slides.length - 1) return undefined
    const timer = setTimeout(next, AUTO_MS)
    return () => clearTimeout(timer)
  }, [paused, index, next, slides.length])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") next()
      if (event.key === "ArrowLeft") prev()
      if (event.key === "Escape" && onClose) onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [next, prev, onClose])

  const slide = slides[index]
  return (
    <section
      className="review"
      aria-label={t("nav.review")}
      onTouchStart={(event) => { touchX.current = event.touches[0].clientX }}
      onTouchEnd={(event) => {
        if (touchX.current === null) return
        const delta = event.changedTouches[0].clientX - touchX.current
        if (delta < -40) next()
        if (delta > 40) prev()
        touchX.current = null
      }}
    >
      <div className="review__top">
        <p className="micro-label">{t("nav.review")} · {year}</p>
        <div className="review__bars" role="progressbar" aria-label={t("nav.review")} aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={slides.length}>
          {slides.map((_, position) => <span key={position} className={position <= index ? "is-done" : ""} />)}
        </div>
        <div className="review__actions">
          <button type="button" className="text-action" onClick={() => window.print()}>{t("review.print")}</button>
          {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label={t("a11y.closeDialog")}><Icon name="x" size={18} /></button>}
        </div>
      </div>
      <div className="review__stage" aria-live="polite">
        <p className="micro-label">{slide.label}</p>
        <p className="review__value">{slide.value}</p>
        <p className="review__sub">{slide.sub}</p>
      </div>
      <div className="review__nav">
        <button type="button" className="icon-button" onClick={prev} disabled={index === 0} aria-label={t("common.previous")}><Icon name="chevronLeft" size={20} /></button>
        <button
          type="button"
          className="text-action"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          {paused ? t("review.paused") : `${index + 1} / ${slides.length}`}
        </button>
        <button type="button" className="icon-button" onClick={next} disabled={index === slides.length - 1} aria-label={t("common.next")}><Icon name="chevronRight" size={20} /></button>
      </div>
    </section>
  )
}
