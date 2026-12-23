import { describe, it, expect } from "vitest"
import {
  parseISODate,
  toISODate,
  todayLocal,
  monthKey,
  shiftMonthKey,
  addMonths,
  startOfMonth,
  endOfMonth,
  monthRange,
  isLeapYear,
  daysInMonth,
  daysInMonthKey,
  monthCalendarDays,
  formatMonthLabel,
  formatDate,
  isToday,
  isYesterday,
  startOfWeek,
  daysBetween,
} from "../lib/dates.js"

describe("parseISODate", () => {
  it("parses in local time, never UTC", () => {
    // new Date("2026-05-01") would be April 30 in UTC+...; we must get May 1.
    const date = parseISODate("2026-05-01")
    expect(date.getFullYear()).toBe(2026)
    expect(date.getMonth()).toBe(4)
    expect(date.getDate()).toBe(1)
  })
  it("rejects impossible dates", () => {
    expect(parseISODate("2026-02-30")).toBeNull()
    expect(parseISODate("2026-13-01")).toBeNull()
    expect(parseISODate("not-a-date")).toBeNull()
    expect(parseISODate(null)).toBeNull()
  })
  it("round-trips through toISODate", () => {
    expect(toISODate(parseISODate("2026-05-01"))).toBe("2026-05-01")
  })
})

describe("todayLocal", () => {
  it("returns local YYYY-MM-DD", () => {
    const d = new Date(2026, 4, 15)
    expect(todayLocal(d)).toBe("2026-05-15")
  })
})

describe("monthKey", () => {
  it("extracts YYYY-MM", () => {
    expect(monthKey("2026-05-01")).toBe("2026-05")
    expect(monthKey(new Date(2026, 0, 3))).toBe("2026-01")
  })
  it("rejects bad input", () => {
    expect(monthKey("bad")).toBeNull()
  })
})

describe("shiftMonthKey / addMonths", () => {
  it("moves between months", () => {
    expect(shiftMonthKey("2026-01", 1)).toBe("2026-02")
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12")
    expect(shiftMonthKey("2026-12", 1)).toBe("2027-01")
  })
  it("clamps day at month boundary (Jan 31 + 1 month)", () => {
    const d = addMonths("2026-01-31", 1)
    expect(toISODate(d)).toBe("2026-02-28")
  })
  it("handles leap year February", () => {
    expect(isLeapYear(2024)).toBe(true)
    expect(isLeapYear(2025)).toBe(false)
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(2025, 2)).toBe(28)
    const d = addMonths("2024-01-31", 1)
    expect(toISODate(d)).toBe("2024-02-29")
  })
  it("daysInMonthKey uses the key", () => {
    expect(daysInMonthKey("2026-02")).toBe(28)
    expect(daysInMonthKey("2024-02")).toBe(29)
    expect(daysInMonthKey("2026-01")).toBe(31)
  })
})

describe("startOfMonth / endOfMonth / monthRange", () => {
  it("returns inclusive month bounds", () => {
    const range = monthRange("2026-05")
    expect(range.start).toBe("2026-05-01")
    expect(range.end).toBe("2026-05-31")
    const start = startOfMonth("2026-05")
    expect(start.getDate()).toBe(1)
    const end = endOfMonth("2026-05")
    expect(end.getDate()).toBe(31)
    expect(end.getHours()).toBe(23)
  })
})

describe("formatMonthLabel / formatDate", () => {
  it("labels a month in French", () => {
    expect(formatMonthLabel("2026-05", "fr-FR")).toContain("mai")
  })
  it("labels a month in English", () => {
    expect(formatMonthLabel("2026-05", "en-US")).toContain("May")
  })
  it("formats a date", () => {
    expect(formatDate("2026-05-01", "fr-FR")).toContain("mai")
  })
})

describe("isToday / isYesterday", () => {
  const now = new Date(2026, 4, 15)
  it("detects today", () => {
    expect(isToday("2026-05-15", now)).toBe(true)
    expect(isToday("2026-05-14", now)).toBe(false)
  })
  it("detects yesterday", () => {
    expect(isYesterday("2026-05-14", now)).toBe(true)
    expect(isYesterday("2026-05-15", now)).toBe(false)
  })
})

describe("startOfWeek / daysBetween", () => {
  it("week start respects first day", () => {
    // 2026-05-15 is a Friday; week starting Monday = 2026-05-11
    const d = startOfWeek("2026-05-15", 1)
    expect(toISODate(d)).toBe("2026-05-11")
  })
  it("counts days between", () => {
    expect(daysBetween("2026-05-01", "2026-05-03")).toBe(2)
  })
})

describe("monthCalendarDays", () => {
  it("aligns the first day of the month to the configured week start", () => {
    const mondayFirst = monthCalendarDays("2026-05", 1)
    expect(mondayFirst).toHaveLength(35)
    expect(mondayFirst.slice(0, 5)).toEqual([null, null, null, null, "2026-05-01"])
    expect(mondayFirst[34]).toBe("2026-05-31")

    const sundayFirst = monthCalendarDays("2026-05", 0)
    expect(sundayFirst).toHaveLength(36)
    expect(sundayFirst.slice(0, 6)).toEqual([null, null, null, null, null, "2026-05-01"])
  })

  it("returns an empty grid for malformed months or week starts", () => {
    expect(monthCalendarDays("2026-13", 1)).toEqual([])
    expect(monthCalendarDays("2026-05", 9)).toEqual([])
  })
})
