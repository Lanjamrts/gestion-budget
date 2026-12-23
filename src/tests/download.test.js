import { describe, it, expect, vi, afterEach } from "vitest"
import { downloadFile } from "../lib/download.js"

afterEach(() => {
  vi.restoreAllMocks()
  delete URL.createObjectURL
  delete URL.revokeObjectURL
})

describe("downloadFile", () => {
  it("creates an object URL, clicks a temporary link and revokes it", async () => {
    URL.createObjectURL = vi.fn(() => "blob:mock")
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
    let captured
    const originalCreate = document.createElement.bind(document)
    vi.spyOn(document, "createElement").mockImplementation((tag) => {
      const element = originalCreate(tag)
      if (tag === "a") captured = element
      return element
    })

    downloadFile("backup.json", "{\"ok\":true}", "application/json")

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    const blob = URL.createObjectURL.mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe("application/json")
    expect(captured.download).toBe("backup.json")
    expect(captured.href).toContain("blob:mock")
    expect(click).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock")
    expect(captured.isConnected).toBe(false)
  })

})
