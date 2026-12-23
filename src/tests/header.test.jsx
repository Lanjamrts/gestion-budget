import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen, within, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "../App.jsx"
import { createDefaultState, serializeState, STORAGE_KEY } from "../lib/schema.js"
import { setLocale } from "../lib/i18n.js"

function seed(overrides = {}) {
  const state = createDefaultState()
  state.settings.onboardingDone = true
  Object.assign(state.settings, overrides)
  localStorage.setItem(STORAGE_KEY, serializeState(state))
}

beforeEach(() => {
  setLocale("fr")
  window.history.replaceState(null, "", "/")
})

afterEach(() => {
  setLocale("fr")
  window.history.replaceState(null, "", "/")
})

describe("header layout and language control", () => {
  it("places the brand in the rail and the period controls between rail and actions", () => {
    seed()
    render(<App />)
    const rail = document.querySelector(".rail")
    expect(within(rail).getByText("Marge")).toBeInTheDocument()
    expect(within(rail).getByRole("navigation", { name: "Sections" })).toBeInTheDocument()
    expect(rail.querySelector(".rail__controls .language-control")).toBeInTheDocument()
    expect(rail.querySelector(".rail__controls .theme-control")).toBeInTheDocument()

    const topbar = document.querySelector(".topbar")
    expect(within(topbar).getByText("Marge")).toBeInTheDocument()
    expect(topbar.querySelector(".topbar__period .period-switcher")).toBeInTheDocument()
    expect(topbar.querySelector(".topbar__actions .command-pill")).toBeInTheDocument()
  })

  it("switches language from the header, supports arrow keys and persists the choice", async () => {
    seed({ locale: "fr" })
    const user = userEvent.setup()
    render(<App />)
    const group = screen.getByRole("radiogroup", { name: "Langue" })
    const french = within(group).getByRole("radio", { name: "Français" })
    const english = within(group).getByRole("radio", { name: "English" })
    expect(french).toHaveAttribute("aria-checked", "true")
    expect(english).toHaveAttribute("aria-checked", "false")

    await user.click(english)
    expect(english).toHaveAttribute("aria-checked", "true")
    expect(english).toHaveFocus()
    await waitFor(() => expect(document.documentElement.lang).toBe("en"))
    expect(within(document.querySelector(".rail")).getByRole("button", { name: "Overview" })).toBeInTheDocument()
    await waitFor(() => expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).settings.locale).toBe("en"))

    await user.keyboard("{ArrowLeft}")
    expect(french).toHaveAttribute("aria-checked", "true")
    expect(french).toHaveFocus()
    await waitFor(() => expect(document.documentElement.lang).toBe("fr"))
    await user.keyboard("{End}")
    expect(english).toHaveAttribute("aria-checked", "true")
    expect(english).toHaveFocus()
  })

  it("keeps the mobile period fallback options compact", () => {
    seed()
    render(<App />)
    const select = screen.getByRole("combobox", { name: "Période" })
    const labels = within(select).getAllByRole("option").map((option) => option.textContent)
    expect(labels).toEqual(["Mois", "3 mois", "Année", "Perso."])
  })
})
