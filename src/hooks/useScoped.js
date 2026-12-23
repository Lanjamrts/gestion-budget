/** Common selectors scoped to the active period. */
import { useMemo } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriod } from "../store/periodStore.jsx"
import { filterByPeriod, summarize, byCategory, averageDailySpend, savingsRate, projectedMonthSpend } from "../lib/stats.js"
import { monthKey, todayLocal, daysInMonthKey } from "../lib/dates.js"

/** @returns {import("../lib/schema.js").Transaction[]} */
export function usePeriodTransactions() {
  const { data } = useBudgetStore()
  const { period } = usePeriod()
  return useMemo(() => filterByPeriod(data.transactions, period), [data.transactions, period])
}

/** @returns {import("../lib/stats.js").Totals & {savingsRate: number, averageDaily: number, projected: number}} */
export function usePeriodStats() {
  const transactions = usePeriodTransactions()
  const { period, state } = usePeriod()
  return useMemo(() => {
    const totals = summarize(transactions)
    const today = todayLocal()
    const totalDays = daysInMonthKey(state.month) || 30
    const isCurrentMonth = period.kind === "month" && period.key === monthKey(today)
    const daysElapsed = isCurrentMonth ? Math.max(1, Number(today.slice(8, 10))) : totalDays
    return {
      ...totals,
      savingsRate: savingsRate(totals),
      averageDaily: averageDailySpend(transactions, period, today),
      projected: period.kind === "month"
        ? projectedMonthSpend(totals.expense, daysElapsed, totalDays)
        : totals.expense,
    }
  }, [transactions, period, state.month])
}

/** @returns {Record<string, number>} */
export function usePeriodByCategory() {
  const transactions = usePeriodTransactions()
  return useMemo(() => byCategory(transactions, "expense"), [transactions])
}

/** True when the active period is the current calendar month. */
export function useIsCurrentMonth() {
  const { period } = usePeriod()
  return period.kind === "month" && period.key === monthKey(todayLocal())
}
