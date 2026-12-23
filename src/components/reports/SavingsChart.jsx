/** Cumulative savings line with linked month scrubbing. */
import { useRef } from "react"
import { max, min } from "d3-array"
import { scaleLinear } from "d3-scale"
import { area, line as d3line, curveMonotoneX } from "d3-shape"
import { compactCurrency, money, monthLabel } from "../../lib/i18n.js"
import { fromMinor } from "../../lib/money.js"
import { formatShortMonthLabel, parseISODate } from "../../lib/dates.js"
import { useMediaQuery } from "../../hooks/useMediaQuery.js"

const DESKTOP = { width: 760, height: 200, margin: { top: 18, right: 68, bottom: 26, left: 58 } }
const COMPACT = { width: 340, height: 170, margin: { top: 16, right: 56, bottom: 26, left: 40 } }

/**
 * @param {{points: Array<{key: string, value: number}>, currency: string, locale: "fr"|"en", t: Function, active: number, onActive: (index: number) => void}} props
 */
export default function SavingsChart({ points, currency, locale, t, active, onActive }) {
  const ref = useRef(null)
  const compact = useMediaQuery("(max-width: 640px)")
  const { width: WIDTH, height: HEIGHT, margin: MARGIN } = compact ? COMPACT : DESKTOP
  const innerW = WIDTH - MARGIN.left - MARGIN.right
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
  const values = points.map((point) => point.value)
  const low = min([0, ...values]) ?? 0
  const high = max([0, ...values]) ?? 0
  const x = scaleLinear().domain([0, Math.max(1, points.length - 1)]).range([0, innerW])
  const y = scaleLinear().domain([low === high ? low - 1 : low, low === high ? high + 1 : high]).nice().range([innerH, 0])
  const ticks = y.ticks(3).filter((tick) => tick >= low && tick <= high || tick === 0)
  const zero = y(0)
  const line = d3line().x((_, index) => x(index)).y((point) => y(point.value)).curve(curveMonotoneX)
  const surface = area().x((_, index) => x(index)).y0(zero).y1((point) => y(point.value)).curve(curveMonotoneX)
  const safeActive = Math.min(Math.max(0, active), Math.max(0, points.length - 1))
  const current = points[safeActive]
  const last = points[points.length - 1]
  const localeTag = locale === "en" ? "en-US" : "fr-FR"
  const monthTick = (key) => {
    if (!compact) return formatShortMonthLabel(key, localeTag)
    const date = parseISODate(key)
    return date ? new Intl.DateTimeFormat(localeTag, { month: "short" }).format(date) : ""
  }

  const pick = (event) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box || !box.width) return
    const px = ((event.clientX - box.left) / box.width) * WIDTH - MARGIN.left
    const ratio = Math.min(1, Math.max(0, px / innerW))
    const index = Math.round(ratio * Math.max(0, points.length - 1))
    if (index !== safeActive) onActive(index)
  }

  const onKeyDown = (event) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); onActive(Math.max(0, safeActive - 1)) }
    if (event.key === "ArrowRight") { event.preventDefault(); onActive(Math.min(points.length - 1, safeActive + 1)) }
    if (event.key === "Home") { event.preventDefault(); onActive(0) }
    if (event.key === "End") { event.preventDefault(); onActive(points.length - 1) }
  }

  return (
    <div className="history-chart-wrap">
      <div className="history-chart__readout" aria-live="polite">
        {current && (
          <>
            <strong>{monthLabel(current.key)}</strong>
            <span>{t("reports.cumulativeSavings")} {money(current.value, currency)}</span>
          </>
        )}
      </div>
      <div
        ref={ref}
        className={`history-chart ${compact ? "history-chart--compact" : ""}`}
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, points.length)}
        aria-valuenow={safeActive + 1}
        aria-valuetext={current ? `${monthLabel(current.key)} · ${money(current.value, currency)}` : ""}
        aria-label={t("reports.savingsSummary", { amount: current ? money(current.value, currency) : "" })}
        onPointerMove={pick}
        onPointerDown={pick}
        onKeyDown={onKeyDown}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={t("reports.savingsSummary", { amount: money(last?.value || 0, currency) })}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={MARGIN.top + y(tick)} y2={MARGIN.top + y(tick)} stroke="var(--line)" strokeWidth="1" />
              <text x={MARGIN.left - 8} y={MARGIN.top + y(tick) + 3.5} textAnchor="end" className="history-chart__tick">
                {compactCurrency(fromMinor(tick, currency), currency, locale)}
              </text>
            </g>
          ))}
          <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={MARGIN.top + zero} y2={MARGIN.top + zero} stroke="var(--line-strong)" strokeWidth="1" />
          <g transform={`translate(${MARGIN.left}, ${MARGIN.top})`}>
            <path d={surface(points) || ""} fill="var(--accent)" opacity="0.08" />
            <path d={line(points) || ""} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {points.map((point, index) => {
              const show = index === points.length - 1 || (index % 2 === 0 && (!compact || index < points.length - 3)) || (!compact && points.length <= 6)
              return show ? (
                <text key={point.key} x={x(index)} y={innerH + 18} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} className="history-chart__tick">
                  {monthTick(point.key)}
                </text>
              ) : null
            })}
            {current && (
              <g>
                <line x1={x(safeActive)} x2={x(safeActive)} y1={0} y2={innerH} stroke="var(--brass)" strokeWidth="1" strokeDasharray="2 3" />
                <circle cx={x(safeActive)} cy={y(current.value)} r="4" fill="var(--brass)" />
              </g>
            )}
            {last && (
              <text x={innerW + 8} y={y(last.value) + 3.5} className="history-chart__end">
                {compactCurrency(fromMinor(last.value, currency), currency, locale)}
              </text>
            )}
          </g>
        </svg>
      </div>
    </div>
  )
}
