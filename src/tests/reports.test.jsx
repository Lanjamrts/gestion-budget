import { seedSample } from "./fixtures/seed.js"
import { describe, it, expect, beforeEach } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "../App.jsx"
import { setLocale } from "../lib/i18n.js"

beforeEach(() => {
  setLocale("fr")
  Object.defineProperty(window.navigator, "language", { value: "fr-FR", configurable: true })
  window.history.replaceState(null, "", "/#/reports")
  seedSample({ tourDone: true })
})

describe("reports page", () => {
  it("links scrubbing across history, savings and category sparklines", async () => {
    render(<App />)
    await screen.findByRole("heading", { name: "Rapports" }, { timeout: 15000 })
    const sliders = await screen.findAllByRole("slider")
    expect(sliders.length).toBeGreaterThanOrEqual(8)
    expect(sliders.every((slider) => slider.getAttribute("aria-valuenow") === "12")).toBe(true)

    const history = sliders[0]
    const savingsHeadingBefore = screen.getByRole("heading", { name: /Épargne cumulée ·/ }).textContent
    history.focus()
    await userEvent.keyboard("{ArrowLeft}")

    expect(history).toHaveAttribute("aria-valuenow", "11")
    await waitFor(() => {
      expect(screen.getAllByRole("slider").every((slider) => slider.getAttribute("aria-valuenow") === "11")).toBe(true)
    })
    expect(screen.getByRole("heading", { name: /Épargne cumulée ·/ }).textContent).not.toBe(savingsHeadingBefore)

    await userEvent.keyboard("{Home}")
    expect(history).toHaveAttribute("aria-valuenow", "1")
    expect(screen.getAllByRole("slider").every((slider) => slider.getAttribute("aria-valuenow") === "1")).toBe(true)
    await userEvent.keyboard("{End}")
    expect(history).toHaveAttribute("aria-valuenow", "12")
  })

  it("offers a table fallback for each chart", async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole("heading", { name: "Rapports" }, { timeout: 15000 })
    const toggles = await screen.findAllByRole("button", { name: "Vue tableau" })
    expect(toggles.length).toBeGreaterThanOrEqual(4)
    await user.click(toggles[0])

    const table = screen.getByRole("table")
    expect(within(table).getAllByRole("row")).toHaveLength(13)
    expect(within(table).getByText("Épargne nette")).toBeInTheDocument()
  })

  it("renders a summary for each top category sparkline", async () => {
    render(<App />)
    await screen.findByRole("heading", { name: "Rapports" }, { timeout: 15000 })
    const sliders = await screen.findAllByRole("slider")
    const sparklines = sliders.slice(2)
    expect(sparklines.length).toBeGreaterThan(0)
    for (const sparkline of sparklines) {
      expect(sparkline.getAttribute("aria-label")).toMatch(/·/)
      expect(sparkline.getAttribute("aria-valuetext")).toMatch(/·/)
    }
  })
})
