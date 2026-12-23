import { describe, it, expect } from "vitest"
import { exportCSV, importCSV, detectSeparator, unescapeInjection, UTF8_BOM } from "../lib/csv.js"

describe("exportCSV", () => {
  it("prefixes with a UTF-8 BOM and uses CRLF", () => {
    const csv = exportCSV([["a", "b"], ["1", "2"]])
    expect(csv.startsWith(UTF8_BOM)).toBe(true)
    expect(csv).toContain("\r\n")
  })
  it("quotes fields containing the separator", () => {
    const csv = exportCSV([["note"], ["a;b"]])
    expect(csv).toContain('"a;b"')
  })
  it("quotes fields containing quotes and doubles them", () => {
    const csv = exportCSV([["note"], ['say "hi"']])
    expect(csv).toContain('"say ""hi"""')
  })
  it("quotes fields containing newlines", () => {
    const csv = exportCSV([["note"], ["line1\nline2"]])
    expect(csv).toContain('"line1\nline2"')
  })
  it("prefixes formula-trigger strings with a single quote", () => {
    const csv = exportCSV([["note"], ["=1+1", "+5", "-3", "@x"]])
    expect(csv).toContain("'=1+1")
    expect(csv).toContain("'+5")
    expect(csv).toContain("'-3")
    expect(csv).toContain("'@x")
  })
  it("leaves numeric values unescaped", () => {
    const csv = exportCSV([["amount"], [-12.5], [0]])
    const lines = csv.split("\r\n")
    expect(lines[1]).toBe("-12.5")
    expect(lines[2]).toBe("0")
  })
  it("supports comma separator", () => {
    const csv = exportCSV([["a,b"]], { separator: "," })
    expect(csv).toContain('"a,b"')
  })
})

describe("importCSV round trip", () => {
  it("imports what it exports", () => {
    const rows = [
      ["Date", "Type", "Category", "Note", "Amount"],
      ["2026-05-01", "expense", "Groceries", "Milk; bread", "42,50"],
      ["2026-05-02", "income", "Salary", 'said "hello"', "1200"],
      ["2026-05-03", "expense", "Other", "note with\nnewline", "10"],
    ]
    const csv = exportCSV(rows)
    const result = importCSV(csv, { separator: ";" })
    expect(result.headers).toEqual(rows[0])
    expect(result.rows).toEqual(rows.slice(1))
    expect(result.errors).toEqual([])
  })
  it("detects the separator", () => {
    expect(detectSeparator("a;b;c")).toBe(";")
    expect(detectSeparator("a,b,c")).toBe(",")
  })
  it("strips the injection prefix on import", () => {
    const rows = [["note"], ["'=1+1"]]
    const csv = exportCSV(rows)
    const result = importCSV(csv, { separator: ";", unescapeInjection: true })
    expect(result.rows[0][0]).toBe("=1+1")
  })
  it("reports unterminated quotes instead of throwing", () => {
    const result = importCSV('"unterminated')
    expect(result.errors.length).toBeGreaterThan(0)
  })
  it("strips a BOM", () => {
    const result = importCSV(UTF8_BOM + "a;b\r\n1;2")
    expect(result.headers).toEqual(["a", "b"])
  })
})

describe("unescapeInjection", () => {
  it("only strips a prefix before a trigger char", () => {
    expect(unescapeInjection("'=1+1")).toBe("=1+1")
    expect(unescapeInjection("'just a quote")).toBe("'just a quote")
    expect(unescapeInjection("=1+1")).toBe("=1+1")
  })
})
