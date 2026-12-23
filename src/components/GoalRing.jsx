/** SVG goal ring with a brass completion tick. */
import { money, t } from "../lib/i18n.js"

/**
 * @param {{saved: number, target: number, name: string, currency: string, locale: "fr"|"en", size?: number}} props
 */
export default function GoalRing({ saved, target, name, currency, locale, size = 108 }) {
  const ratio = target > 0 ? Math.min(1, Math.max(0, saved / target)) : 0
  const radius = size / 2 - 7
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - ratio)
  const label = t("goal.progressLabel", { name, percent: `${Math.round(ratio * 100)}%` }, locale)

  return (
    <div className="goal-ring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <circle className="goal-ring__track" cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth="6" />
        <circle
          className={`goal-ring__value ${ratio >= 1 ? "goal-ring__value--done" : ""}`}
          cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth="6"
          strokeDasharray={circumference} strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <line
          className="goal-ring__tick"
          x1={size / 2 + radius + 1} y1={size / 2}
          x2={size / 2 + radius + 7} y2={size / 2}
          strokeWidth="2"
        />
        <text className="goal-ring__percent" x="50%" y="50%" textAnchor="middle" dominantBaseline="central">
          {Math.round(ratio * 100)}%
        </text>
      </svg>
      <span className="goal-ring__name">{name}</span>
      <span className="goal-ring__amount">
        {money(saved, currency, locale)} / {money(target, currency, locale)}
      </span>
    </div>
  )
}
