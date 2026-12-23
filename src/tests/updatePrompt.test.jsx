import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UpdatePrompt } from "../components/UpdatePrompt.jsx"
import { setPwaState, resetPwaStub, getPwaCalls } from "./pwaStub.js"

let originalServiceWorker

beforeEach(() => {
  resetPwaStub()
  sessionStorage.clear()
  originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, "serviceWorker")
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { controller: {} },
  })
})

afterEach(() => {
  resetPwaStub()
  sessionStorage.clear()
  if (originalServiceWorker) Object.defineProperty(navigator, "serviceWorker", originalServiceWorker)
  else delete navigator.serviceWorker
})

describe("UpdatePrompt", () => {
  it("never appears on a fresh install when only offlineReady is set", () => {
    setPwaState({ offlineReady: true, needRefresh: false })
    render(<UpdatePrompt />)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(screen.queryByText(/mise à jour/i)).not.toBeInTheDocument()
  })

  it("never appears without an active service worker controller", () => {
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { controller: null } })
    setPwaState({ needRefresh: true })
    render(<UpdatePrompt />)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("shows the update action only when a waiting worker signals needRefresh", async () => {
    const user = userEvent.setup()
    setPwaState({ needRefresh: true })
    render(<UpdatePrompt />)
    expect(screen.getByText("Une mise à jour est disponible.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Recharger" }))
    expect(getPwaCalls()).toEqual([true])
  })

  it("can be dismissed and is not shown again for the same waiting version after reload", async () => {
    const user = userEvent.setup()
    setPwaState({ needRefresh: true })
    const first = render(<UpdatePrompt />)
    await user.click(screen.getByRole("button", { name: "Fermer" }))
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    first.unmount()

    setPwaState({ needRefresh: true })
    render(<UpdatePrompt />)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })
})
