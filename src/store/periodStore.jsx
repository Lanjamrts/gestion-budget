/** Period selection, shared by every widget and persisted in the URL. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { monthKey, shiftMonthKey, todayLocal, isValidMonthKey, isValidISODate, monthRange, formatDate } from "../lib/dates.js"
import { useT } from "./I18nContext.jsx"
import { monthLabel as formatMonthLabel } from "../lib/i18n.js"

const PeriodContext = createContext(null)
const VIEWS = ["month", "last3", "year", "custom"]

/**
 * @returns {{view: string, month: string, from: string, to: string}}
 */
function readFromUrl() {
  const params = new URLSearchParams(globalThis.location?.search || "")
  const today = todayLocal()
  const currentMonth = monthKey(today)
  const view = VIEWS.includes(params.get("view")) ? params.get("view") : "month"
  const month = isValidMonthKey(params.get("month")) ? params.get("month") : currentMonth
  const range = monthRange(month) || { start: `${month}-01`, end: `${month}-31` }
  return {
    view,
    month,
    from: isValidISODate(params.get("from")) ? params.get("from") : range.start,
    to: isValidISODate(params.get("to")) ? params.get("to") : range.end,
  }
}

/**
 * @param {{view: string, month: string, from: string, to: string}} state
 * @returns {import("../lib/stats.js").Period}
 */
function buildPeriod(state) {
  if (state.view === "last3") {
    return {
      kind: "months",
      keys: [shiftMonthKey(state.month, -2), shiftMonthKey(state.month, -1), state.month].filter(Boolean),
    }
  }
  if (state.view === "year") return { kind: "year", year: Number(state.month.slice(0, 4)) }
  if (state.view === "custom") return { kind: "range", start: state.from, end: state.to }
  return { kind: "month", key: state.month }
}

/** @param {{children: import("react").ReactNode}} props */
export function PeriodProvider({ children }) {
  const [state, setState] = useState(readFromUrl)
  const t = useT()

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location?.search || "")
    params.set("view", state.view)
    params.set("month", state.month)
    if (state.view === "custom") {
      params.set("from", state.from)
      params.set("to", state.to)
    } else {
      params.delete("from")
      params.delete("to")
    }
    globalThis.history?.replaceState(null, "", `${globalThis.location?.pathname || "/"}?${params}${globalThis.location?.hash || ""}`)
  }, [state])

  useEffect(() => {
    const onPop = () => setState(readFromUrl())
    globalThis.addEventListener?.("popstate", onPop)
    return () => globalThis.removeEventListener?.("popstate", onPop)
  }, [])

  const setMonth = useCallback((month) => {
    if (!isValidMonthKey(month)) return
    setState((current) => {
      const range = monthRange(month) || current
      return { ...current, month, from: range.start || current.from, to: range.end || current.to }
    })
  }, [])

  const shiftMonth = useCallback((count) => {
    setState((current) => {
      const next = shiftMonthKey(current.month, count)
      if (!next) return current
      const range = monthRange(next) || current
      return { ...current, month: next, from: range.start || current.from, to: range.end || current.to }
    })
  }, [])

  const goToday = useCallback(() => {
    const today = todayLocal()
    const month = monthKey(today)
    const range = monthRange(month)
    setState({ view: "month", month, from: range.start, to: range.end })
  }, [])

  const setView = useCallback((view) => {
    if (!VIEWS.includes(view)) return
    setState((current) => ({ ...current, view }))
  }, [])

  const setCustom = useCallback((from, to) => {
    setState((current) => ({
      ...current,
      view: "custom",
      ...(isValidISODate(from) ? { from } : {}),
      ...(isValidISODate(to) ? { to } : {}),
    }))
  }, [])

  const period = useMemo(() => buildPeriod(state), [state])
  const label = useMemo(() => {
    if (state.view === "last3") return t("period.last3")
    if (state.view === "year") return String(Number(state.month.slice(0, 4)))
    if (state.view === "custom") return `${formatDate(state.from)} – ${formatDate(state.to)}`
    return formatMonthLabel(state.month)
  }, [state, t])

  const value = useMemo(() => ({
    state, period, label,
    isCurrentMonth: state.month === monthKey(todayLocal()),
    setMonth, shiftMonth, goToday, setView, setCustom,
  }), [state, period, label, setMonth, shiftMonth, goToday, setView, setCustom])

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
}

/** @returns {{state: object, period: import("../lib/stats.js").Period, label: string, isCurrentMonth: boolean, setMonth: Function, shiftMonth: Function, goToday: Function, setView: Function, setCustom: Function}} */
export function usePeriod() {
  const context = useContext(PeriodContext)
  if (!context) throw new Error("usePeriod must be used inside PeriodProvider")
  return context
}
