/** Trigger a browser download for generated text content. */
/**
 * @param {string} filename
 * @param {string} content
 * @param {string} type
 */
export function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
