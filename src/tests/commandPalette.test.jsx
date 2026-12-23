import { seedSample } from "./fixtures/seed.js"
import { describe, it, expect, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "../App.jsx"
import { setLocale } from "../lib/i18n.js"
import { STORAGE_KEY } from "../lib/schema.js"

beforeEach(() => {
  setLocale("fr")
  Object.defineProperty(window.navigator, "language", { value: "fr-FR", configurable: true })
  window.history.replaceState(null, "", "/")
  seedSample()
})

async function openFresh(user) {
  render(<App />)
  const skip = await screen.findByRole("button", { name: "Passer" })
  await user.click(skip)
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  await user.keyboard("{Control>}k{/Control}")
  const dialog = await screen.findByRole("dialog", { name: "Rechercher ou aller" }, { timeout: 10000 })
  const input = screen.getByRole("textbox", { name: "Rechercher ou aller" })
  return { dialog, input }
}

describe("command palette", () => {
  it("adds a transaction from a plain-language entry", async () => {
    const user = userEvent.setup()
    const { input } = await openFresh(user)
    await user.type(input, "café 4,50 hier")
    const option = await screen.findByRole("option", { name: /Ajouter .* 4,50/ }, { timeout: 8000 })
    expect(option).toHaveAttribute("aria-selected", "true")
    await user.keyboard("{Enter}")

    expect(await screen.findByText("Transaction ajoutée")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rechercher ou aller" })).not.toBeInTheDocument())
    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEY)
      expect(raw).toBeTruthy()
      const saved = JSON.parse(raw)
      expect(saved.transactions.some((tx) => tx.note === "café" && tx.amount === 450)).toBe(true)
    })
  })

  it("navigates to goals and opens the new-goal form", async () => {
    const user = userEvent.setup()
    await openFresh(user)
    const option = await screen.findByRole("option", { name: /Nouvel objectif/ }, { timeout: 3000 })
    await user.click(option)
    await waitFor(() => expect(window.location.hash).toBe("#/goals"))
    expect(await screen.findByRole("dialog", { name: "Nouvel objectif" }, { timeout: 2000 })).toBeInTheDocument()
  })

})
