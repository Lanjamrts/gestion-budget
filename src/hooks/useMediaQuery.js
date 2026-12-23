/** Subscribes to a CSS media query; defaults to false when matchMedia is unavailable. */
import { useEffect, useState } from "react"

export function useMediaQuery(query) {
  const read = () => Boolean(globalThis.matchMedia?.(query)?.matches)
  const [matches, setMatches] = useState(read)

  useEffect(() => {
    const media = globalThis.matchMedia?.(query)
    if (!media?.addEventListener) return undefined
    const onChange = (event) => setMatches(event.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [query])

  return matches
}
