/**
 * RFC 4180 CSV export/import. No locale or currency knowledge lives here:
 * callers pass rows of already-formatted strings.
 */

export const UTF8_BOM = "\uFEFF"

const DANGEROUS_PREFIX = /^[=+\-@]/

/**
 * Escape one cell for RFC 4180 output. Strings beginning with a spreadsheet
 * formula trigger character are prefixed with a single quote to prevent CSV
 * injection; numeric values are considered safe and left untouched.
 * @param {unknown} value
 * @param {{separator?: string, injection?: boolean}} [options]
 * @returns {string}
 */
export function escapeCell(value, { separator = ";", injection = true } = {}) {
  if (value === null || value === undefined) return ""
  let text = typeof value === "number" ? String(value) : String(value)
  if (injection && typeof value === "string" && DANGEROUS_PREFIX.test(text)) {
    text = `'${text}`
  }
  if (text.includes('"') || text.includes(separator) || /[\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/**
 * Serialise rows to a BOM-prefixed, CRLF-terminated CSV string.
 * @param {Array<Array<unknown>>} rows first row is usually the header.
 * @param {{separator?: "; "|",", injection?: boolean, bom?: boolean}} [options]
 * @returns {string}
 */
export function exportCSV(rows, { separator = ";", injection = true, bom = true } = {}) {
  if (separator !== ";" && separator !== ",") {
    throw new Error("CSV separator must be ';' or ','")
  }
  const body = rows
    .map((row) => row.map((cell) => escapeCell(cell, { separator, injection })).join(separator))
    .join("\r\n")
  return (bom ? UTF8_BOM : "") + body + (rows.length ? "\r\n" : "")
}

/**
 * Guess the separator from the first non-empty line (outside quotes).
 * @param {string} text
 * @returns {";"|","}
 */
export function detectSeparator(text) {
  const source = String(text).replace(/^\uFEFF/, "")
  const line = source.split(/\r?\n/, 1)[0] || ""
  let semicolons = 0
  let commas = 0
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') i += 1
      else quoted = !quoted
    } else if (!quoted) {
      if (char === ";") semicolons += 1
      if (char === ",") commas += 1
    }
  }
  return commas > semicolons ? "," : ";"
}

/**
 * Remove the injection-protection prefix added by {@link escapeCell}.
 * @param {string} cell
 * @returns {string}
 */
export function unescapeInjection(cell) {
  return typeof cell === "string" && cell.startsWith("'") && DANGEROUS_PREFIX.test(cell.slice(1))
    ? cell.slice(1)
    : cell
}

/**
 * Parse CSV text into rows, honouring quotes, doubled quotes, embedded
 * newlines and both LF and CRLF line endings. Malformed quotes are reported
 * in `errors` rather than thrown.
 * @param {string} text
 * @param {{separator?: "; "|",", header?: boolean, unescapeInjection?: boolean}} [options]
 * @returns {{headers: string[], rows: string[][], errors: string[]}}
 */
export function importCSV(
  text,
  { separator = ";", header = true, unescapeInjection: stripInjection = false } = {}
) {
  if (separator !== ";" && separator !== ",") {
    throw new Error("CSV separator must be ';' or ','")
  }
  const source = String(text).replace(/^\uFEFF/, "")
  const records = []
  const errors = []
  let field = ""
  let record = []
  let quoted = false
  let quoteClosed = false

  const pushField = () => {
    record.push(stripInjection ? unescapeInjection(field) : field)
    field = ""
    quoteClosed = false
  }
  const pushRecord = () => {
    pushField()
    if (record.length > 1 || record[0] !== "") records.push(record)
    record = []
  }

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
          quoteClosed = true
        }
      } else {
        field += char
      }
      continue
    }
    if (char === '"' && field === "") {
      quoted = true
    } else if (char === separator) {
      pushField()
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1
      pushRecord()
    } else {
      field += char
    }
  }

  if (quoted) errors.push("unterminated-quote")
  if (field !== "" || record.length > 0 || quoteClosed) pushRecord()

  const headers = header && records.length ? records.shift().map((cell) => cell.trim()) : []
  return { headers, rows: records, errors }
}
