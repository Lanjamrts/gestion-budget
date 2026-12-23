/** Period switcher: month arrows, picker, Today, view modes and custom range. */
import { usePeriod } from "../store/periodStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { IconButton } from "../ui/IconButton.jsx"
import { Icon } from "../ui/Icon.jsx"
import { SegmentedControl } from "../ui/SegmentedControl.jsx"
import { MonthPicker } from "./MonthPicker.jsx"

export function PeriodSwitcher() {
  const { state, label, setMonth, shiftMonth, goToday, setView, setCustom } = usePeriod()
  const t = useT()
  const views = [
    { value: "month", label: t("period.thisMonthShort"), ariaLabel: t("period.thisMonth") },
    { value: "last3", label: t("period.last3Short"), ariaLabel: t("period.last3") },
    { value: "year", label: t("period.thisYearShort"), ariaLabel: t("period.thisYear") },
    { value: "custom", label: t("period.customShort"), ariaLabel: t("period.custom") },
  ]

  return (
    <div className="period-switcher">
      <div className="period-switcher__nav">
        <IconButton name="chevronLeft" label={t("period.previous")} onClick={() => shiftMonth(-1)} />
        {state.view === "month" ? (
          <MonthPicker month={state.month} onSelect={setMonth} />
        ) : (
          <span className="period-switcher__label" aria-live="polite">{label}</span>
        )}
        <IconButton name="chevronRight" label={t("period.next")} onClick={() => shiftMonth(1)} />
        <button type="button" className="button button--ghost button--sm period-switcher__today" aria-label={t("common.today")} title={t("common.today")} onClick={goToday}>
          <Icon name="target" size={14} />
          <span className="period-switcher__today-label">{t("common.today")}</span>
        </button>
      </div>
      <div className="period-switcher__controls">
        <div className="period-switcher__views">
          <SegmentedControl options={views} value={state.view} onChange={setView} label={t("period.view")} />
        </div>
        <select
          className="field__input field__select period-switcher__select"
          value={state.view}
          onChange={(event) => setView(event.target.value)}
          aria-label={t("period.view")}
        >
          {views.map((view) => <option key={view.value} value={view.value}>{view.label}</option>)}
        </select>
        {state.view === "custom" && (
          <div className="period-switcher__range">
            <input type="date" className="field__input field__input--compact" value={state.from} onChange={(e) => setCustom(e.target.value, state.to)} aria-label={t("period.from")} />
            <span>–</span>
            <input type="date" className="field__input field__input--compact" value={state.to} onChange={(e) => setCustom(state.from, e.target.value)} aria-label={t("period.to")} />
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">{label}</span>
    </div>
  )
}

export default PeriodSwitcher
