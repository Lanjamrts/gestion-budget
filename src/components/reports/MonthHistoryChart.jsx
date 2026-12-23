/** 12-month income vs spending bars with a net-savings line and linked scrubbing. */
import { useRef } from "react"
import { scaleBand, scaleLinear } from "d3-scale"
import { line as d3line, curveMonotoneX } from "d3-shape"
import { money, monthLabel, compactCurrency } from "../../lib/i18n.js"
import { fromMinor } from "../../lib/money.js"
import { formatShortMonthLabel, parseISODate } from "../../lib/dates.js"
import { useMediaQuery } from "../../hooks/useMediaQuery.js"

const DESKTOP = { width: 760, height: 270, margin: { top: 18, right: 68, bottom: 30, left: 58 } }
const COMPACT = { width: 340, height: 220, margin: { top: 16, right: 56, bottom: 28, left: 40 } }

/**
 * @param {{rows: Array<{key: string, income: number, expense: number, net: number}>, currency: string, locale: "fr"|"en", t: Function, active: number, onActive: (index: number) => void}} props
 */
export default function MonthHistoryChart({ rows, currency, locale, t, active, onActive }) {
  const ref = useRef(null)
  const compact = useMediaQuery("(max-width: 640px)")
  const { width: WIDTH, height: HEIGHT, margin: MARGIN } = compact ? COMPACT : DESKTOP
  const innerW = WIDTH - MARGIN.left - MARGIN.right
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
  const x = scaleBand().domain(rows.map((row) => row.key)).range([0, innerW]).paddingInner(0.42).paddingOuter(0.18)
  const values = rows.flatMap((row) => [row.income, row.expense, row.net])
  const y = scaleLinear().domain([Math.min(0, ...values), Math.max(0, ...values)]).nice().range([innerH, 0])
  const ticks = y.ticks(4)
  const zero = y(0)
  const netPath = d3line()
    .x((row) => x(row.key) + x.bandwidth() / 2)
    .y((row) => y(row.net))
    .curve(curveMonotoneX)(rows) || ""
  const band = x.bandwidth()
  const barW = Math.max(3, band / 2 - 1)
  const last = rows[rows.length - 1]
  const localeTag = locale === "en" ? "en-US" : "fr-FR"
  const monthTick = (key) => {
    if (!compact) return formatShortMonthLabel(key, localeTag)
    const date = parseISODate(key)
    return date ? new Intl.DateTimeFormat(localeTag, { month: "short" }).format(date) : ""
  }
  const safeActive = Math.min(Math.max(0, active), Math.max(0, rows.length - 1))
  const current = rows[safeActive]

  const pick = (event) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box || !box.width) return
    const px = ((event.clientX - box.left) / box.width) * WIDTH - MARGIN.left
    const ratio = Math.min(1, Math.max(0, px / innerW))
    const index = Math.min(rows.length - 1, Math.floor(ratio * rows.length))
    if (index !== safeActive) onActive(index)
  }

  const onKeyDown = (event) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); onActive(Math.max(0, safeActive - 1)) }
    if (event.key === "ArrowRight") { event.preventDefault(); onActive(Math.min(rows.length - 1, safeActive + 1)) }
    if (event.key === "Home") { event.preventDefault(); onActive(0) }
    if (event.key === "End") { event.preventDefault(); onActive(rows.length - 1) }
  }

  return (
    <div className="history-chart-wrap">
      <div className="history-chart__readout" aria-live="polite">
        {current && (
          <>
            <strong>{monthLabel(current.key)}</strong>
            <span><i className="key key--income" />{t("summary.income")} {money(current.income, currency)}</span>
            <span><i className="key key--expense" />{t("summary.expense")} {money(current.expense, currency)}</span>
            <span className={current.net >= 0 ? "is-positive" : "is-negative"}>{t("reports.netSavings")} {money(current.net, currency)}</span>
          </>
        )}
      </div>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, rows.length)}
        aria-valuenow={safeActive + 1}
        aria-valuetext={current ? monthLabel(current.key) : ""}
        aria-label={t("reports.historySummary", { month: current ? monthLabel(current.key) : "" })}
        className={`history-chart ${compact ? "history-chart--compact" : ""}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onKeyDown={onKeyDown}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={t("reports.incomeVsExpense")}>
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
            {rows.map((row, index) => {
              const cx = x(row.key) || 0
              const incomeY = y(Math.max(0, row.income))
              const expenseY = y(Math.max(0, row.expense))
              const showMonth = !compact || index === rows.length - 1 || (index % 2 === 0 && index < rows.length - 3)
              return (
                <g key={row.key}>
                  <rect x={cx} y={incomeY} width={barW} height={Math.abs(zero - incomeY)} fill="var(--positive)" opacity={index === safeActive ? 1 : 0.72} rx="2" />
                  <rect x={cx + barW + 1} y={expenseY} width={barW} height={Math.abs(zero - expenseY)} fill="var(--ink-2)" opacity={index === safeActive ? 1 : 0.55} rx="2" />
                  {index === safeActive && (
                    <line x1={cx + band / 2} x2={cx + band / 2} y1={0} y2={innerH} stroke="var(--brass)" strokeWidth="1" strokeDasharray="2 3" />
                  )}
                  {showMonth && (
                    <text x={cx + band / 2} y={innerH + 18} textAnchor="middle" className="history-chart__tick">
                      {monthTick(row.key)}
                    </text>
                  )}
                </g>
              )
            })}
            <path d={netPath} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {last && (
              <g>
                <circle cx={(x(last.key) || 0) + band / 2} cy={y(last.net)} r="3" fill="var(--accent)" />
                <text x={innerW + 8} y={y(last.net) + 3.5} className="history-chart__end">
                  {compactCurrency(fromMinor(last.net, currency), currency, locale)}
                </text>
              </g>
            )}
          </g>
        </svg>
      </div>
      <p className="chart-hint micro-label">{t("reports.scrubHint")}</p>
    </div>
  )
}
