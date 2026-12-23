/** Accessible modal/drawer: focus trap, Escape, focus restoration. */
import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { useT } from "../store/I18nContext.jsx"
import { IconButton } from "./IconButton.jsx"

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** @param {{open: boolean, onClose: () => void, title: string, children: import("react").ReactNode, side?: boolean}} props */
export function Modal({ open, onClose, title, children, side = false }) {
  const panel = useRef(null)
  const previous = useRef(null)
  const t = useT()

  useEffect(() => {
    if (!open) return undefined
    previous.current = document.activeElement
    const first = panel.current?.querySelector(FOCUSABLE)
    first?.focus()
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        onClose()
      }
      if (event.key !== "Tab" || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }
    document.addEventListener("keydown", onKey, true)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey, true)
      document.body.style.overflow = previousOverflow
      previous.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div role="presentation" className={`modal-backdrop ${side ? "modal-backdrop--side" : ""}`} onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className={`modal-panel ${side ? "modal-panel--side" : ""}`} ref={panel} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <IconButton name="x" label={t("a11y.closeDialog")} onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body
  )
}
