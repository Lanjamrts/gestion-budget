import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import PeriodSwitcher from "../components/PeriodSwitcher.jsx"
import { PeriodProvider } from "../store/periodStore.jsx"
import { setLocale } from "../lib/i18n.js"

function renderSwitcher(search = "/?view=month&month=2026-05") {
  window.history.replaceState(null, "", search)
  return render(
    <PeriodProvider>
      <PeriodSwitcher />
    </PeriodProvider>
  )
}

beforeEach(() => setLocale("fr"))
afterEach(() => {
  setLocale("fr")
  window.history.replaceState(null, "", "/")
})

describe("MonthPicker", () => {
  it("opens a localized month grid focused on the selected month", async () => {
    const user = userEvent.setup()
    renderSwitcher()
    const trigger = screen.getByRole("button", { name: "Choisir un mois" })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    expect(trigger).toHaveTextContent("mai 2026")

    await user.click(trigger)
    const dialog = screen.getByRole("dialog", { name: "Choisir un mois" })
    expect(trigger).toHaveAttribute("aria-expanded", "true")
    expect(within(dialog).getByText("2026")).toBeInTheDocument()
    const months = within(dialog).getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"))
    expect(months).toHaveLength(12)
    expect(months[0]).toHaveTextContent("janvier")
    expect(months[11]).toHaveTextContent("décembre")
    expect(within(dialog).getByRole("button", { name: "mai" })).toHaveAttribute("aria-pressed", "true")
    expect(within(dialog).getByRole("button", { name: "mai" })).toHaveFocus()
  })

  it("uses the active locale for month names", async () => {
    setLocale("en")
    const user = userEvent.setup()
    renderSwitcher()
    await user.click(screen.getByRole("button", { name: "Pick a month" }))
    const dialog = screen.getByRole("dialog", { name: "Pick a month" })
    expect(within(dialog).getByRole("button", { name: "January" })).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "May" })).toHaveAttribute("aria-pressed", "true")
    expect(within(dialog).getByRole("button", { name: "May" })).toHaveFocus()
  })

  it("supports year stepping, keyboard navigation and selection with URL persistence", async () => {
    const user = userEvent.setup()
    renderSwitcher()
    const trigger = screen.getByRole("button", { name: "Choisir un mois" })
    await user.click(trigger)
    let dialog = screen.getByRole("dialog", { name: "Choisir un mois" })
    const may = within(dialog).getByRole("button", { name: "mai" })
    expect(may).toHaveFocus()

    await user.keyboard("{ArrowRight}")
    expect(within(dialog).getByRole("button", { name: "juin" })).toHaveFocus()
    await user.keyboard("{ArrowDown}")
    expect(within(dialog).getByRole("button", { name: "septembre" })).toHaveFocus()
    await user.keyboard("{ArrowLeft}")
    expect(within(dialog).getByRole("button", { name: "août" })).toHaveFocus()
    await user.keyboard("{Home}")
    expect(within(dialog).getByRole("button", { name: "janvier" })).toHaveFocus()
    await user.keyboard("{End}")
    expect(within(dialog).getByRole("button", { name: "décembre" })).toHaveFocus()

    await user.click(within(dialog).getByRole("button", { name: "Année suivante" }))
    expect(within(dialog).getByText("2027")).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Année précédente" }))
    expect(within(dialog).getByText("2026")).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Année suivante" }))
    await user.click(within(dialog).getByRole("button", { name: "janvier" }))

    await waitFor(() => expect(window.location.search).toContain("month=2027-01"))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveTextContent("janvier 2027")
  })

  it("closes with Escape or an outside click and restores trigger focus on Escape", async () => {
    const user = userEvent.setup()
    renderSwitcher()
    const trigger = screen.getByRole("button", { name: "Choisir un mois" })
    await user.click(trigger)
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await user.click(document.body)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
