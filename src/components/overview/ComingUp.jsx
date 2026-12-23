/** Next 14 days of recurring items as a vertical timeline, plus goal ring. */
import { useMemo } from "react"
import { upcomingOccurrences } from "../../lib/recurring.js"
import { date, money, t } from "../../lib/i18n.js"
import GoalRing from "../GoalRing.jsx"

/**
 * @param {{recurring: Array<object>, goals: Array<object>, today: string, currency: string, locale: "fr"|"en"}} props
 */
export default function ComingUp({ recurring, goals, today, currency, locale }) {
  const upcoming = useMemo(() => recurring
    .flatMap((rule) => upcomingOccurrences(rule, today, 14).map((occurrence) => ({ rule, date: occurrence })))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6), [recurring, today])
  const goal = goals[0]

  return (
    <div className="coming-up">
      <section>
        <h2 className="panel-title">{t("recurring.upcoming")}</h2>
        {upcoming.length ? (
          <ol className="timeline">
            {upcoming.map(({ rule, date: day }) => (
              <li key={`${rule.id}-${day}`} className="timeline__item">
                <span className="timeline__dot" aria-hidden="true" />
                <span className="timeline__date micro-label">{date(day, { day: "numeric", month: "short" }, locale)}</span>
                <span className="timeline__note">{rule.note || t(rule.type === "income" ? "summary.income" : "summary.expense", {}, locale)}</span>
                <span className={`timeline__amount numeric ${rule.type === "income" ? "is-positive" : ""}`}>
                  {rule.type === "income" ? "+" : "−"}{money(rule.amount, currency, locale)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="prose muted">{t("recurring.none", {}, locale)}</p>
        )}
      </section>
      {goal && (
        <section className="coming-up__goal">
          <h2 className="panel-title">{t("card.goal", {}, locale)}</h2>
          <GoalRing
            saved={goal.saved}
            target={goal.target}
            name={goal.name}
            currency={currency}
            locale={locale}
            size={96}
          />
        </section>
      )}
    </div>
  )
}
