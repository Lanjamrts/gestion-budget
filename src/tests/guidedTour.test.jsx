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

const persistedTourDone = () => {
  const raw = localStorage.getItem(STORAGE_KEY)
  return raw ? JSON.parse(raw).settings.tourDone : undefined
}

describe("guided tour", () => {
  it("walks through steps, traps focus and persists dismissal on Escape", async () => {
    const user = userEvent.setup()
    render(<App />)
    const first = await screen.findByRole("dialog", { name: "La palette" })
    expect(first).toHaveAttribute("aria-modal", "false")
    expect(screen.getByText("Visite rapide · 1 / 3")).toBeInTheDocument()
    await waitFor(() => expect(document.activeElement).toBe(first))

    await user.click(screen.getByRole("button", { name: "Suivant" }))
    expect(screen.getByRole("dialog", { name: "La période" })).toBeInTheDocument()
    expect(screen.getByText("Visite rapide · 2 / 3")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Retour" }))
    expect(screen.getByRole("dialog", { name: "La palette" })).toBeInTheDocument()

    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "La palette" })).not.toBeInTheDocument())
    await waitFor(() => expect(persistedTourDone()).toBe(true))
  })

  it("can be skipped from the first step", async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole("dialog", { name: "La palette" })
    await user.click(screen.getByRole("button", { name: "Passer" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(persistedTourDone()).toBe(true))
  })

  it("finishes on the last step", async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole("dialog", { name: "La palette" })
    await user.click(screen.getByRole("button", { name: "Suivant" }))
    await user.click(screen.getByRole("button", { name: "Suivant" }))
    expect(screen.getByRole("dialog", { name: "À dépenser aujourd'hui" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Terminer" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(persistedTourDone()).toBe(true))
  })
})
