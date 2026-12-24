import { StrictMode } from "react"
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import ChatBot from "../components/ChatBot.jsx"
import { BudgetProvider } from "../store/budgetStore.jsx"
import { askAI } from "../lib/ai.js"

vi.mock("../lib/ai.js", () => ({
  askAI: vi.fn().mockResolvedValue("Réponse Gemini"),
  summarize: vi.fn(),
}))

describe("assistant panel", () => {
  it("opens, answers and closes when scrollIntoView returns a promise", () => {
    Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve())
    render(<StrictMode><BudgetProvider><ChatBot /></BudgetProvider></StrictMode>)
    const toggle = screen.getByRole("button", { name: /assistant/i })
    fireEvent.click(toggle)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "combien me reste-t-il ?" } })
    fireEvent.submit(screen.getByRole("textbox").closest("form"))
    fireEvent.click(toggle)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("sends questions to Gemini without requiring an opt-in checkbox", async () => {
    render(<BudgetProvider><ChatBot /></BudgetProvider>)
    fireEvent.click(screen.getByRole("button", { name: /assistant/i }))
    expect(screen.queryByRole("checkbox")).toBeNull()
    expect(screen.queryByText(/envoyés à Google|sent to Google/i)).toBeNull()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Explique mes dépenses" } })
    fireEvent.submit(screen.getByRole("textbox").closest("form"))
    await waitFor(() => expect(askAI).toHaveBeenCalled())
  })
})
