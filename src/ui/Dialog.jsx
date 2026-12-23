/** Confirmation dialog with explicit confirm/cancel actions. */
import { useT } from "../store/I18nContext.jsx"
import { Button } from "./Button.jsx"
import { Modal } from "./Modal.jsx"

/** @param {{open: boolean, title: string, message: string, children?: import("react").ReactNode, confirmLabel?: string, onConfirm: () => void, onCancel: () => void, danger?: boolean}} props */
export function Dialog({ open, title, message, children, confirmLabel, onConfirm, onCancel, danger = false }) {
  const t = useT()
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="dialog__message">{message}</p>
      {children}
      <div className="dialog__actions">
        <Button variant="secondary" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
          {confirmLabel || t("common.confirm")}
        </Button>
      </div>
    </Modal>
  )
}
