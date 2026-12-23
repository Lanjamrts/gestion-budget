/** Live "what can I spend per day" calculator; submitting creates the budget. */
import { useId, useState } from "react"
import { computePlan } from "../lib/plan.js"
import { toMinor, fromMinor } from "../lib/money.js"
import { money, t } from "../lib/i18n.js"

const FIELDS = ["income", "rent", "bills", "savings"]
/** Figures shown only until the visitor types their income. */
const EXAMPLES = {
  EUR: { income: 240000, rent: 75000, bills: 20000, savings: 25000 },
  USD: { income: 300000, rent: 95000, bills: 25000, savings: 30000 },
  MGA: { income: 1500000, rent: 400000, bills: 150000, savings: 200000 },
}
const SEGMENTS = ["rent", "bills", "savings", "spent", "left"]

export default function PlanCalculator({ locale, currency, onSubmit }) {
  const id = useId()
  const EXAMPLE = EXAMPLES[currency] || EXAMPLES.EUR
  const [raw, setRaw] = useState({})
  const parse = (value) => {
    if (value === undefined || value.trim() === "") return null
    const minor = toMinor(value, currency)
    return Number.isSafeInteger(minor) && minor >= 0 ? minor : 0
  }
  const typed = Object.fromEntries([...FIELDS, "spent"].map((key) => [key, parse(raw[key])]))
  const isExample = !typed.income
  const input = isExample ? EXAMPLE : typed
  const plan = computePlan(input)
  const total = Math.max(1, plan.rent + plan.bills + plan.savings + plan.spent + plan.left)

  const field = (key, placeholder) => (
    <label key={key} className="plan__field" htmlFor={`${id}-${key}`}>
      <span>{t(`lp.field.${key}`, {}, locale)}</span>
      <input
        id={`${id}-${key}`}
        inputMode="decimal"
        autoComplete="off"
        placeholder={fromMinor(placeholder, currency).toLocaleString(locale === "fr" ? "fr-FR" : "en-GB", { useGrouping: false })}
        value={raw[key] ?? ""}
        onChange={(event) => setRaw((current) => ({ ...current, [key]: event.target.value }))}
      />
    </label>
  )

  return (
    <form
      className="plan"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isExample) onSubmit(typed)
      }}
    >
      <div className="plan__result" aria-live="polite">
        <p className="plan__label">
          {t("lp.daily", {}, locale)}
          {isExample && <span className="plan__tag">{t("lp.example", {}, locale)}</span>}
        </p>
        <p className="plan__amount">{money(plan.daily, currency, locale)}</p>
        <p className="plan__sub">
          {t("lp.leftFor", { left: money(plan.left, currency, locale), days: plan.remainingDays }, locale)}
        </p>
        <div className="plan__bar" aria-hidden="true">
          {SEGMENTS.map((key) => (
            <i key={key} className={`plan__seg plan__seg--${key}`} style={{ flexGrow: plan[key] / total }} />
          ))}
        </div>
        <ul className="plan__legend">
          {SEGMENTS.map((key) => (
            <li key={key}>
              <i className={`plan__seg--${key}`} />
              {t(`lp.seg.${key}`, {}, locale)} <b>{money(plan[key], currency, locale)}</b>
            </li>
          ))}
        </ul>
        {plan.free < 0 && <p className="plan__warn">{t("lp.negative", {}, locale)}</p>}
      </div>
      <div className="plan__fields">
        {FIELDS.map((key) => field(key, EXAMPLE[key]))}
        {field("spent", plan.estimate)}
        <p className="plan__hint">{t("lp.spentHint", {}, locale)}</p>
        <button type="submit" className="button button--primary button--lg plan__submit" disabled={isExample}>
          {t(isExample ? "lp.needIncome" : "lp.create", {}, locale)}
        </button>
      </div>
    </form>
  )
}
