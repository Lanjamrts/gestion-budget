/** Hash-based section routing (no router dependency). */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

export const SECTIONS = ["overview", "transactions", "budgets", "goals", "accounts", "categories", "recurring", "reports", "review", "settings"]

const NavContext = createContext(null)

function readHash() {
  const value = globalThis.location?.hash?.replace(/^#\/?/, "") || "overview"
  return SECTIONS.includes(value) ? value : "overview"
}

/** @param {{children: import("react").ReactNode}} props */
export function NavProvider({ children }) {
  const [section, setSection] = useState(readHash)

  useEffect(() => {
    if (!globalThis.location?.hash) globalThis.history?.replaceState(null, "", `${globalThis.location.pathname}${globalThis.location.search}#/overview`)
    const onHash = () => setSection(readHash())
    globalThis.addEventListener?.("hashchange", onHash)
    return () => globalThis.removeEventListener?.("hashchange", onHash)
  }, [])

  const navigate = useCallback((next) => {
    if (!SECTIONS.includes(next)) return
    const commit = () => {
      globalThis.location.hash = `/${next}`
      setSection(next)
    }
    const doc = globalThis.document
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (doc?.startViewTransition && !reduced) doc.startViewTransition(commit)
    else commit()
  }, [])

  const value = useMemo(() => ({ section, navigate }), [section, navigate])
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>
}

/** @returns {{section: string, navigate: (section: string) => void}} */
export function useNav() {
  const context = useContext(NavContext)
  if (!context) throw new Error("useNav must be used inside NavProvider")
  return context
}
