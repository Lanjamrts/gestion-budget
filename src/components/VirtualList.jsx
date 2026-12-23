/** Minimal fixed-viewport virtual list for large transaction files. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"

/**
 * @param {{
 *   rows: Array<object>,
 *   height?: number,
 *   estimate?: number,
 *   overscan?: number,
 *   className?: string,
 *   rowKey: (row: object, index: number) => string,
 *   rowHeight: (row: object) => number,
 *   renderRow: (row: object, index: number) => import("react").ReactNode,
 *   ariaLabel?: string,
 * }} props
 */
export function VirtualList({
  rows,
  height = 560,
  estimate = 64,
  overscan = 6,
  className = "",
  rowKey,
  rowHeight,
  renderRow,
  ariaLabel,
}) {
  const containerRef = useRef(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(height)

  useLayoutEffect(() => {
    const node = containerRef.current
    if (!node) return undefined
    const measure = () => setViewport(node.clientHeight || height)
    measure()
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(measure)
      observer.observe(node)
      return () => observer.disconnect()
    }
    return undefined
  }, [height])

  const { offsets, total } = useMemo(() => {
    const next = new Array(rows.length)
    let running = 0
    for (let index = 0; index < rows.length; index += 1) {
      next[index] = running
      running += rowHeight(rows[index]) || estimate
    }
    return { offsets: next, total: running }
  }, [rows, rowHeight, estimate])

  const findIndex = useCallback((target) => {
    let low = 0
    let high = rows.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (offsets[mid] + (rowHeight(rows[mid]) || estimate) <= target) low = mid + 1
      else high = mid
    }
    return low
  }, [offsets, rows, rowHeight, estimate])

  const start = Math.max(0, findIndex(scrollTop) - overscan)
  const end = Math.min(rows.length, findIndex(scrollTop + viewport) + overscan + 1)
  const visible = []
  for (let index = start; index < end; index += 1) {
    visible.push({ row: rows[index], index })
  }

  return (
    <div
      ref={containerRef}
      className={`virtual-list ${className}`}
      style={{ height, overflowY: "auto", position: "relative" }}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      role="region"
      aria-label={ariaLabel}
    >
      <div style={{ height: total, position: "relative" }}>
        {visible.map(({ row, index }) => (
          <div
            key={rowKey(row, index)}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${offsets[index]}px)`,
              height: rowHeight(row) || estimate,
            }}
            data-index={index}
          >
            {renderRow(row, index)}
          </div>
        ))}
      </div>
    </div>
  )
}

export default VirtualList
