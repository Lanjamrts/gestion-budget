/** Hand-built SVG month river: cumulative income, spending and budget pace. */
import { useMemo, useRef } from "react"
import { smoothLine, smoothArea } from "../lib/chartPath.js"
import { fractionToDay, riverDayLabel } from "../lib/monthRiver.js"
import { compactCurrency, t } from "../lib/i18n.js"

const W = 600
const H = 180
const PAD = { top: 12, right: 8, bottom: 22, left: 8 }

/**
 * @param {{series: object, currency: string, locale: "fr"|"en", day: number, onScrub?: (day: number) => void, animate?: boolean, compact?: boolean}} props
 */
export default function MonthRiver({ series, currency, locale, day, onScrub, animate = false, compact = false }) {
  const svgRef = useRef(null)
  const { days, max, daysInMonth } = series
  const active = Math.min(Math.max(1, day), daysInMonth)

  const scales = useMemo(() => {
    const span = Math.max(1, daysInMonth - 1)
    const x = (day) => PAD.left + ((day - 1) / span) * (W - PAD.left - PAD.right)
    const top = Math.max(1, max) * 1.08
    const y = (value) => (H - PAD.bottom) - (value / top) * (H - PAD.bottom - PAD.top)
    return { x, y }
  }, [daysInMonth, max])

  const paths = useMemo(() => {
    if (!days.length) return { income: "", expense: "", expenseArea: "", pace: "" }
    const incomePoints = days.map((d) => ({ x: scales.x(d.day), y: scales.y(d.cumIncome) }))
    const expensePoints = days.map((d) => ({ x: scales.x(d.day), y: scales.y(d.cumExpense) }))
    const pacePoints = days.map((d) => ({ x: scales.x(d.day), y: scales.y(d.pace) }))
    return {
      income: smoothLine(incomePoints),
      expense: smoothLine(expensePoints),
      expenseArea: smoothArea(expensePoints, H - PAD.bottom),
      pace: smoothLine(pacePoints),
    }
  }, [days, scales])

  const activePoint = days[active - 1] || days[days.length - 1]
  const ticks = [1, Math.round(daysInMonth / 2), daysInMonth]
  const summary = t("river.summary", { day: active, total: daysInMonth }, locale)

  const scrubAt = (clientX) => {
    if (!onScrub || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const fraction = (clientX - rect.left) / Math.max(1, rect.width)
    onScrub(fractionToDay(fraction, daysInMonth))
  }

  return (
    <div className={`month-river ${compact ? "month-river--compact" : ""}`}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={`month-river__svg ${animate ? "month-river__svg--draw" : ""}`}
        role="img"
        aria-label={summary}
        tabIndex={onScrub ? 0 : undefined}
        onPointerMove={(event) => { if (event.buttons || event.pointerType === "touch") scrubAt(event.clientX) }}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture?.(event.pointerId); scrubAt(event.clientX) }}
        onKeyDown={(event) => {
          if (!onScrub) return
          if (event.key === "ArrowLeft") { event.preventDefault(); onScrub(Math.max(1, active - 1)) }
          if (event.key === "ArrowRight") { event.preventDefault(); onScrub(Math.min(daysInMonth, active + 1)) }
        }}
      >
        <line className="month-river__baseline" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
        {paths.pace && <path className="month-river__pace" d={paths.pace} />}
        {paths.expenseArea && <path className="month-river__area" d={paths.expenseArea} pathLength={1} />}
        {paths.income && <path className="month-river__income" d={paths.income} pathLength={1} />}
        {paths.expense && <path className="month-river__expense" d={paths.expense} pathLength={1} />}
        {activePoint && (
          <g className="month-river__marker">
            <line
              x1={scales.x(activePoint.day)} x2={scales.x(activePoint.day)}
              y1={PAD.top} y2={H - PAD.bottom}
            />
            <circle cx={scales.x(activePoint.day)} cy={scales.y(activePoint.cumExpense)} r={4.5} />
          </g>
        )}
        {ticks.map((tick) => (
          <text key={tick} className="month-river__tick" x={scales.x(tick)} y={H - 4}
            textAnchor={tick === 1 ? "start" : tick === daysInMonth ? "end" : "middle"}>
            {tick}
          </text>
        ))}
      </svg>
      {activePoint && (
        <div className="month-river__legend">
          <span><i className="month-river__key month-river__key--expense" />{t("river.spent", {}, locale)} <strong>{compactCurrency(activePoint.cumExpense / 100, currency, locale)}</strong></span>
          <span><i className="month-river__key month-river__key--income" />{t("river.income", {}, locale)} <strong>{compactCurrency(activePoint.cumIncome / 100, currency, locale)}</strong></span>
          <span className="month-river__date">{riverDayLabel(activePoint.date, locale === "fr" ? "fr-FR" : "en-GB")}</span>
        </div>
      )}
    </div>
  )
}
