import { describe, it, expect, afterEach } from "vitest"
import { render, screen, within } from "@testing-library/react"
import { SpendCalendar } from "../components/SpendCalendar.jsx"
import { setLocale } from "../lib/i18n.js"

afterEach(() => setLocale("fr"))

function makeDays(amounts = {}) {
  return Array.from({ length: 31 }, (_, index) => {
    const day = String(index + 1).padStart(2, "0")
    return { date: `2026-05-${day}`, amount: amounts[day] || 0 }
  })
}

describe("SpendCalendar", () => {
  it("renders a seven-column month grid respecting firstDayOfWeek", () => {
    const { rerender } = render(
      <SpendCalendar month="2026-05" days={makeDays()} currency="EUR" firstDayOfWeek={1} today="2026-05-15" />
    )
    const headers = document.querySelectorAll(".heat-calendar__weekdays span")
    expect([...headers].map((node) => node.textContent.toLowerCase())).toEqual([
      "lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim.",
    ])
    expect(screen.getAllByRole("button")).toHaveLength(31)
    expect(document.querySelectorAll(".heat-calendar__blank")).toHaveLength(4)

    rerender(
      <SpendCalendar month="2026-05" days={makeDays()} currency="EUR" firstDayOfWeek={0} today="2026-05-15" />
    )
    const sundayHeaders = document.querySelectorAll(".heat-calendar__weekdays span")
    expect(sundayHeaders[0].textContent.toLowerCase()).toBe("dim.")
    expect(document.querySelectorAll(".heat-calendar__blank")).toHaveLength(5)
  })

  it("shows day numbers, four intensity levels, today outline and focusable tooltips", () => {
    render(
      <SpendCalendar
        month="2026-05"
        days={makeDays({ "01": 0, "02": 1000, "03": 4500, "04": 7500, "05": 10000, "15": 2500 })}
        currency="EUR"
        firstDayOfWeek={1}
        today="2026-05-15"
      />
    )
    const day = (n) => screen.getByRole("button", { name: new RegExp(`^${n} mai 2026`) })
    expect(day(1)).toHaveTextContent("1")
    expect(day(1)).toHaveClass("heat-calendar__level--0")
    expect(day(2)).toHaveClass("heat-calendar__level--1")
    expect(day(3)).toHaveClass("heat-calendar__level--2")
    expect(day(4)).toHaveClass("heat-calendar__level--3")
    expect(day(5)).toHaveClass("heat-calendar__level--4")
    expect(day(15)).toHaveClass("is-today")
    expect(day(15)).toHaveAccessibleName(/Aujourd'hui/)
    expect(within(day(15)).getByText(/15 mai 2026.*25,00/)).toBeInTheDocument()

    const legend = document.querySelector(".heat-calendar__legend")
    expect(legend).toHaveTextContent("Moins")
    expect(legend).toHaveTextContent("Plus")
    expect(legend.querySelectorAll(".heat-calendar__swatch")).toHaveLength(4)
  })
})
