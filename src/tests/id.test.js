import { describe, it, expect } from "vitest"
import { createId } from "../lib/id.js"

describe("createId", () => {
  it("uses the given prefix", () => {
    expect(createId("tx").startsWith("tx-")).toBe(true)
  })
  it("generates distinct ids", () => {
    expect(createId("tx")).not.toBe(createId("tx"))
  })
})
