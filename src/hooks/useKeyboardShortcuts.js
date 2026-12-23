/** Global keyboard shortcuts, disabled while typing. */
import { useEffect, useRef, useState } from "react"
import { SECTIONS } from "../store/navStore.jsx"

/** @param {{openForm: () => void, openCommand: () => void, navigate: (section: string) => void, shiftMonth: (count: number) => void}} props */
export function useKeyboardShortcuts({ openForm, openCommand, navigate, shiftMonth }) {
  const [showHelp, setShowHelp] = useState(false)
  const pendingG = useRef(false)
  const timer = useRef(null)

  useEffect(() => {
    const isTyping = (target) => target instanceof HTMLElement && (
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable
    )
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault()
        openCommand?.()
        return
      }
      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === "?") { setShowHelp(true); return }
      if (event.key === "n" || event.key === "N") { event.preventDefault(); openForm(); return }
      if (event.key === "/") { event.preventDefault(); openCommand?.(); return }
      if (event.key === "ArrowLeft") { event.preventDefault(); shiftMonth(-1); return }
      if (event.key === "ArrowRight") { event.preventDefault(); shiftMonth(1); return }
      if (pendingG.current) {
        pendingG.current = false
        const map = { r: "reports", t: "transactions", b: "budgets", s: "settings", o: "overview", g: "goals", a: "accounts", c: "categories" }
        const section = map[event.key.toLowerCase()]
        if (section && SECTIONS.includes(section)) navigate(section)
        return
      }
      if (event.key === "g" || event.key === "G") {
        pendingG.current = true
        clearTimeout(timer.current)
        timer.current = setTimeout(() => { pendingG.current = false }, 1200)
      }
    }
    globalThis.addEventListener?.("keydown", onKey)
    return () => {
      globalThis.removeEventListener?.("keydown", onKey)
      clearTimeout(timer.current)
    }
  }, [openForm, openCommand, navigate, shiftMonth])

  return { showHelp, setShowHelp }
}
