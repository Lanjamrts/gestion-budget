/** Budgets page: monthly limits and the default carried forward. */
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriod } from "../store/periodStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { money } from "../lib/i18n.js"
import { fromMinor, toMinor } from "../lib/money.js"
import BudgetProgress from "../components/BudgetProgress.jsx"

export default function Budgets() {
  const { data, actions } = useBudgetStore()
  const { state } = usePeriod()
  const t = useT()
  const currency = data.settings.currency
  const expenseCategories = data.categories.filter((c) => c.type === "expense")

  return (
    <div className="page-stack">
      <BudgetProgress />
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">{t("budget.monthlyDefault")}</h2>
          <span className="panel__hint">{t("budget.defaultHint")}</span>
        </div>
        <div className="default-budgets">
          {expenseCategories.map((category) => {
            const value = data.budgets.defaults[category.id]
            return (
              <label key={category.id} className="default-budget">
                <span className="default-budget__name">{t(category.nameKey || category.name) || category.name}</span>
                <input
                  className="field__input field__input--compact numeric"
                  type="text"
                  defaultValue={value === undefined ? "" : String(fromMinor(value, currency))}
                  aria-label={`${t("budget.editLimit")} ${t(category.nameKey || category.name) || category.name}`}
                  onBlur={(event) => {
                    const raw = event.target.value.trim()
                    const minor = raw === "" ? null : toMinor(raw, currency)
                    actions.setBudget(category.id, Number.isSafeInteger(minor) && minor >= 0 ? minor : null, null)
                  }}
                  onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur() }}
                />
                <span className="default-budget__formatted">{value === undefined ? t("common.noLimit") : money(value, currency)}</span>
              </label>
            )
          })}
        </div>
        <p className="panel__footnote">{state.month}</p>
      </section>
    </div>
  )
}
