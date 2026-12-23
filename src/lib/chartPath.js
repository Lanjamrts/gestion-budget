/**
 * Lightweight SVG path builders (no d3) for the eager month-river chart.
 * @typedef {{x: number, y: number}} Point
 */

/**
 * Smooth open line using Catmull-Rom converted to cubic Bezier segments.
 * @param {Point[]} points
 * @returns {string}
 */
export function smoothLine(points) {
  if (!points.length) return ""
  if (points.length === 1) return `M${points[0].x},${points[0].y}`
  let path = `M${points[0].x},${points[0].y}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    // Keep control points inside the segment so cumulative curves never overshoot.
    const clamp = (y) => Math.min(Math.max(y, Math.min(p1.y, p2.y)), Math.max(p1.y, p2.y))
    path += ` C${c1x.toFixed(2)},${clamp(c1y).toFixed(2)} ${c2x.toFixed(2)},${clamp(c2y).toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`
  }
  return path
}

/**
 * Closed area between a smooth line and a baseline.
 * @param {Point[]} points
 * @param {number} baseline
 * @returns {string}
 */
export function smoothArea(points, baseline) {
  if (!points.length) return ""
  const first = points[0]
  const last = points[points.length - 1]
  return `${smoothLine(points)} L${last.x},${baseline} L${first.x},${baseline} Z`
}
