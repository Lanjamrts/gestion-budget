import { describe, it, expect } from "vitest"
import { averageMonthlyContribution, estimatedCompletionDate } from "../lib/goals.js"

function goal(overrides = {}) {
  return {
    id: "goal-1",
    name: "Voyage",
    target: 40000,
    saved: 10000,
    color: "#4F7A6A",
    contributions: [],
    ...overrides,
  }
}

function entry(amount, date, id = `c-${date}`) {
  return { id, amount, date }
}

describe("averageMonthlyContribution", () => {
  it("returns 0 without contributions or positive amounts", () => {
    expect(averageMonthlyContribution(goal())).toBe(0)
    expect(averageMonthlyContribution(null)).toBe(0)
    expect(averageMonthlyContribution(goal({ contributions: [entry(-500, "2026-01-10")] }))).toBe(0)
  })

  it("averages positive contributions across inclusive months", () => {
    const g = goal({
      contributions: [
        entry(10000, "2026-01-15"),
        entry(10000, "2026-02-15"),
        entry(20000, "2026-03-15"),
        entry(-5000, "2026-03-20"),
      ],
    })
    expect(averageMonthlyContribution(g)).toBe(13333)
  })

  it("counts a single month as one month and clamps long gaps", () => {
    expect(averageMonthlyContribution(goal({ contributions: [entry(5000, "2026-05-03")] }))).toBe(5000)
  })

  it("ignores entries with invalid dates", () => {
    const g = goal({ contributions: [entry(5000, "nope"), entry(5000, "2026-01-01")] })
    expect(averageMonthlyContribution(g)).toBe(5000)
    expect(averageMonthlyContribution(goal({ contributions: [entry(5000, "nope")] }))).toBe(0)
  })
})

describe("estimatedCompletionDate", () => {
  it("returns null when already complete or without pace", () => {
    expect(estimatedCompletionDate(goal({ saved: 40000 }))).toBeNull()
    expect(estimatedCompletionDate(goal({ saved: 50000 }))).toBeNull()
    expect(estimatedCompletionDate(goal())).toBeNull()
    expect(estimatedCompletionDate(null)).toBeNull()
  })

  it("projects from the last contribution using the average pace", () => {
    const g = goal({
      saved: 20000,
      contributions: [entry(10000, "2026-01-15"), entry(10000, "2026-02-15")],
    })
    expect(averageMonthlyContribution(g)).toBe(10000)
    expect(estimatedCompletionDate(g)).toBe("2026-04-15")
  })

  it("clamps the projected day to the target month", () => {
    const g = goal({
      target: 3100,
      saved: 3000,
      contributions: [entry(100, "2026-01-31")],
    })
    expect(estimatedCompletionDate(g)).toBe("2026-02-28")
  })
})
