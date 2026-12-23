import { describe, it, expect } from "vitest"
import { applyPlan, computePlan, savePlan, readPlan, clearPlan } from "../lib/plan.js"
import { createDefaultState } from "../lib/schema.js"
import { prepareInitialState } from "../store/budgetStore.jsx"

const now = new Date(2026, 11, 23, 12)
const input = { income: 240000, rent: 75000, bills: 20000, savings: 25000 }

describe("computePlan", () => {
  it("estimates what was already spent and divides the rest by the days left", () => {
    const plan = computePlan(input, now)
    expect(plan.free).toBe(120000)
    expect(plan.spent).toBe(plan.estimate)
    expect(plan.remainingDays).toBe(9)
    expect(plan.left).toBe(120000 - plan.spent)
    expect(plan.daily).toBe(Math.floor(plan.left / 9))
  })

  it("keeps a typed amount, including zero", () => {
    expect(computePlan({ ...input, spent: 0 }, now).left).toBe(120000)
  })

  it("never goes below zero", () => {
    expect(computePlan({ income: 1000, rent: 5000 }, now)).toMatchObject({ daily: 0, left: 0, free: -4000 })
    expect(computePlan(undefined, now).daily).toBe(0)
  })
})

describe("applyPlan", () => {
  it("creates recurring rules, the envelope and the opening expense", () => {
    const state = applyPlan(createDefaultState(), input, { now, locale: "en" })
    expect(state.recurring.map((rule) => rule.amount)).toEqual([240000, 75000, 20000])
    expect(state.budgets.total.default).toBe(215000)
    expect(state.transactions).toHaveLength(1)
    expect(state.transactions[0].date).toBe("2026-12-23")
  })

  it("never touches existing data", () => {
    const used = applyPlan(createDefaultState(), input, { now })
    expect(applyPlan(used, { income: 1 }, { now })).toBe(used)
    const empty = createDefaultState()
    expect(applyPlan(empty, {}, { now })).toBe(empty)
  })
})

describe("pending plan", () => {
  it("is turned into a budget, repeatably", () => {
    savePlan(input, localStorage)
    const { data } = prepareInitialState({ storage: localStorage, now })
    expect(data.recurring).toHaveLength(3)
    expect(prepareInitialState({ storage: localStorage, now }).data.recurring).toHaveLength(3)
    clearPlan(localStorage)
    expect(readPlan(localStorage)).toBeNull()
  })

  it("ignores unreadable input", () => {
    localStorage.setItem("marge-plan", "{oops")
    expect(readPlan(localStorage)).toBeNull()
  })
})
