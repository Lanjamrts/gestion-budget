import { describe, expect, it, vi, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"
import Ticker from "../components/Ticker.jsx"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("Ticker", () => {
  it("renders the formatted amount for assistive tech and visible cells", () => {
    const { container } = render(<Ticker minor={123456} currency="EUR" locale="fr" label="Total" />)
    expect(container.querySelector(".sr-only").textContent).toContain("Total")
    expect(container.querySelector(".sr-only").textContent).toContain("1")
    expect(container.querySelectorAll(".ticker__digit.is-rolling").length).toBe(0)
    expect(container.textContent).toContain("1")
  })
  it("renders an English prefix currency", () => {
    const { container } = render(<Ticker minor={1234} currency="USD" locale="en" />)
    expect(container.querySelector(".ticker__currency").textContent).toBe("$")
  })
  it("does not render rolling digits on the first paint", () => {
    const { container } = render(<Ticker minor={1000} currency="EUR" locale="fr" />)
    expect(container.querySelectorAll(".ticker__digit").length).toBe(0)
  })
  it("rolls changed digits only when the value changes", () => {
    const { container, rerender } = render(<Ticker minor={1000} currency="EUR" locale="fr" />)
    rerender(<Ticker minor={2500} currency="EUR" locale="fr" />)
    const rolling = container.querySelectorAll(".ticker__digit.is-rolling")
    expect(rolling.length).toBe(2)
    expect(rolling[0].textContent).toBe("12")
    expect(rolling[1].textContent).toBe("05")
    expect(rolling[0].style.getPropertyValue("--ticker-i")).toBe("0")
    expect(rolling[1].style.getPropertyValue("--ticker-i")).toBe("20")
  })
  it("does not roll when the amount is unchanged", () => {
    const { container, rerender } = render(<Ticker minor={2500} currency="EUR" locale="fr" />)
    rerender(<Ticker minor={2500} currency="EUR" locale="fr" />)
    expect(container.querySelectorAll(".ticker__digit.is-rolling").length).toBe(0)
  })
  it("rolls only the changed digit when separators stay put", () => {
    const { container, rerender } = render(<Ticker minor={100000} currency="EUR" locale="en" />)
    rerender(<Ticker minor={200000} currency="EUR" locale="en" />)
    expect(container.querySelectorAll(".ticker__digit.is-rolling").length).toBe(1)
    expect(container.textContent).toContain("2,000.00")
  })
  it("disables rolling when animate is false", () => {
    const { container, rerender } = render(<Ticker minor={1000} currency="EUR" locale="fr" animate={false} />)
    rerender(<Ticker minor={2500} currency="EUR" locale="fr" animate={false} />)
    expect(container.querySelectorAll(".ticker__digit.is-rolling").length).toBe(0)
  })
  it("disables rolling under reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} })
    const { container, rerender } = render(<Ticker minor={1000} currency="EUR" locale="fr" />)
    rerender(<Ticker minor={2500} currency="EUR" locale="fr" />)
    expect(container.querySelectorAll(".ticker__digit.is-rolling").length).toBe(0)
  })
  it("hides the visible part from assistive technology", () => {
    const { container } = render(<Ticker minor={1000} currency="EUR" locale="fr" />)
    expect(container.querySelector(".ticker__value").getAttribute("aria-hidden")).toBe("true")
  })
})
