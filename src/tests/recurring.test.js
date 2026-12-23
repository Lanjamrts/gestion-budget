import { describe, it, expect } from "vitest"
import { generateOccurrences, upcomingOccurrences } from "../lib/recurring.js"

const rule = (overrides) => ({
  id: "r1",
  type: "expense",
  amount: 1000,
  categoryId: "groceries",
  accountId: "acc",
  note: "x",
  frequency: "monthly",
  startDate: "2026-01-15",
  ...overrides,
})

describe("generateOccurrences", () => {
  it("generates monthly occurrences anchored on the start date", () => {
    expect(generateOccurrences(rule(), "2026-04-15")).toEqual([
      "2026-01-15", "2026-02-15", "2026-03-15", "2026-04-15",
    ])
  })
  it("skips occurrences up to lastGeneratedDate (idempotent)", () => {
    expect(generateOccurrences(rule({ lastGeneratedDate: "2026-02-15" }), "2026-04-15")).toEqual([
      "2026-03-15", "2026-04-15",
    ])
  })
  it("generates weekly occurrences", () => {
    expect(generateOccurrences(rule({ frequency: "weekly", startDate: "2026-01-01" }), "2026-01-22")).toEqual([
      "2026-01-01", "2026-01-08", "2026-01-15", "2026-01-22",
    ])
  })
  it("generates yearly occurrences", () => {
    expect(generateOccurrences(rule({ frequency: "yearly", startDate: "2026-05-10" }), "2028-05-10")).toEqual([
      "2026-05-10", "2027-05-10", "2028-05-10",
    ])
  })
  it("respects endDate", () => {
    expect(generateOccurrences(rule({ endDate: "2026-02-20" }), "2026-04-15")).toEqual([
      "2026-01-15", "2026-02-15",
    ])
  })
  it("clamps the 31st to shorter months", () => {
    expect(generateOccurrences(rule({ startDate: "2026-01-31" }), "2026-03-31")).toEqual([
      "2026-01-31", "2026-02-28", "2026-03-31",
    ])
  })
  it("returns empty for invalid rules", () => {
    expect(generateOccurrences(null, "2026-05-01")).toEqual([])
    expect(generateOccurrences(rule({ startDate: "bad" }), "2026-05-01")).toEqual([])
    expect(generateOccurrences(rule(), "bad")).toEqual([])
  })
})

describe("upcomingOccurrences", () => {
  it("returns dates inside the next-30-day window", () => {
    expect(upcomingOccurrences(rule({ startDate: "2026-01-10" }), "2026-05-01", 30)).toEqual([
      "2026-05-10",
    ])
  })
  it("returns empty for an invalid from date", () => {
    expect(upcomingOccurrences(rule(), "bad", 30)).toEqual([])
  })
})
