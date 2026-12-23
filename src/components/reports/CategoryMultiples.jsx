/** Small multiples: one sparkline per top expense category, linked to the active month. */
import { max } from "d3-array"
import { scaleLinear } from "d3-scale"
import { line as d3line, curveMonotoneX } from "d3-shape"
import { money, monthLabel, t as translate } from "../../lib/i18n.js"

const W = 180
const H = 46

/**
 * @param {{items: Array<{categoryId: string, values: number[], total: number}>, keys: string[], categories: Array<object>, currency: string, locale: "fr"|"en", active: number, onActive: (index: number) => void, t: Function}} props
 */
export default function CategoryMultiples({ items, keys, categories, currency, locale, active, onActive, t }) {
  const safeActive = Math.min(Math.max(0, active), Math.max(0, keys.length - 1))
  const nameOf = (id) => {
    const category = categories.find((item) => item.id === id)
    return category ? (translate(category.nameKey || category.name, {}, locale) || category.name) : id
  }
  const pick = (event, values) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (!box.width) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    onActive(Math.round(ratio * Math.max(0, values.length - 1)))
  }

  if (!items.length) return <p className="prose muted">{t("reports.empty")}</p>

  return (
    <div className="category-multiples" role="group" aria-label={t("reports.evolutionSummary")}>
      {items.map((item) => {
        const top = max(item.values) || 1
        const x = scaleLinear().domain([0, Math.max(1, item.values.length - 1)]).range([0, W - 8])
        const y = scaleLinear().domain([0, top]).range([H - 6, 6])
        const path = d3line().x((_, index) => x(index) + 4).y((value) => y(value)).curve(curveMonotoneX)(item.values) || ""
        const value = item.values[safeActive] || 0
        const color = categories.find((category) => category.id === item.categoryId)?.color
        const label = nameOf(item.categoryId)
        return (
          <figure key={item.categoryId} className="category-multiple">
            <figcaption>
              <span className="category-multiple__name">{label}</span>
              <span className="category-multiple__value numeric">{money(value, currency, locale)}</span>
            </figcaption>
            <div
              role="slider"
              tabIndex={0}
              aria-valuemin={1}
              aria-valuemax={Math.max(1, keys.length)}
              aria-valuenow={safeActive + 1}
              aria-valuetext={`${monthLabel(keys[safeActive])} · ${money(value, currency, locale)}`}
              aria-label={`${label} · ${monthLabel(keys[safeActive])} · ${money(value, currency, locale)}`}
              className="category-multiple__chart"
              onPointerMove={(event) => pick(event, item.values)}
              onPointerDown={(event) => pick(event, item.values)}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") { event.preventDefault(); onActive(Math.max(0, safeActive - 1)) }
                if (event.key === "ArrowRight") { event.preventDefault(); onActive(Math.min(keys.length - 1, safeActive + 1)) }
                if (event.key === "Home") { event.preventDefault(); onActive(0) }
                if (event.key === "End") { event.preventDefault(); onActive(keys.length - 1) }
              }}
            >
              <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <path d={path} fill="none" stroke={color || "var(--accent)"} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={x(safeActive) + 4} cy={y(value)} r="3.2" fill="var(--brass)" stroke="var(--surface)" strokeWidth="1.5" />
              </svg>
            </div>
          </figure>
        )
      })}
    </div>
  )
}
