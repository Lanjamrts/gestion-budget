/** Category management: create, edit, reorder, archive and reassign on delete. */
import { useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { CATEGORY_PALETTE } from "../lib/schema.js"
import { Button } from "../ui/Button.jsx"
import { Modal } from "../ui/Modal.jsx"
import { Dialog } from "../ui/Dialog.jsx"
import { Input } from "../ui/Input.jsx"
import { Select } from "../ui/Select.jsx"
import { Icon } from "../ui/Icon.jsx"

const ICONS = ["home", "basket", "car", "heart", "gamepad", "bag", "receipt", "graduation", "repeat", "package", "briefcase", "laptop", "gift", "trending"]

function CategoryEditor({ category, onClose }) {
  const { actions } = useBudgetStore()
  const t = useT()
  const [name, setName] = useState(category?.name || "")
  const [color, setColor] = useState(category?.color || CATEGORY_PALETTE[0])
  const [icon, setIcon] = useState(category?.icon || "package")
  const [type, setType] = useState(category?.type || "expense")
  const [error, setError] = useState("")
  const save = (event) => {
    event.preventDefault()
    if (!name.trim()) { setError(t("validation.nameRequired")); return }
    const payload = { name: name.trim(), color, icon, type }
    if (category) actions.updateCategory(category.id, payload)
    else actions.addCategory({ ...payload, order: 999 })
    onClose()
  }
  return (
    <form className="tx-form" onSubmit={save}>
      <Input label={t("common.name")} value={name} error={error} onChange={(e) => setName(e.target.value)} />
      <Select label={t("common.type")} value={type} onChange={(e) => setType(e.target.value)}
        options={[{ value: "expense", label: t("transaction.expense") }, { value: "income", label: t("transaction.income") }]} />
      <div className="field">
        <span className="field__label">{t("common.color")}</span>
        <div className="color-choices">
          {CATEGORY_PALETTE.map((value) => (
            <button key={value} type="button" className={`color-choice ${color === value ? "is-active" : ""}`}
              style={{ background: value }} onClick={() => setColor(value)} aria-label={`${t("a11y.categoryColor")} ${value}`} />
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field__label">{t("common.icon")}</span>
        <div className="icon-choices">
          {ICONS.map((value) => (
            <button key={value} type="button" className={`icon-choice ${icon === value ? "is-active" : ""}`}
              onClick={() => setIcon(value)} aria-label={`${t("common.icon")} ${value}`}>
              <Icon name={value} size={16} />
            </button>
          ))}
        </div>
      </div>
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}

export default function Categories() {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [reassignTo, setReassignTo] = useState("")
  const [showArchived, setShowArchived] = useState(false)

  const categories = [...data.categories].filter((c) => showArchived || !c.archived).sort((a, b) => a.order - b.order)
  const usage = (id) => data.transactions.filter((tx) => tx.categoryId === id).length

  const requestDelete = (category) => {
    const count = usage(category.id)
    if (count > 0) {
      const alternative = data.categories.find((c) => c.id !== category.id && c.type === category.type)
      setReassignTo(alternative?.id || "")
    }
    setDeleting(category)
  }

  return (
    <section className="page-stack">
      <div className="quiet-page__head quiet-page__head--row">
        <h1 className="page-title">{t("category.manage")}</h1>
        <div className="panel__tools">
          <label className="checkbox checkbox--compact"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />{t("category.showArchived")}</label>
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} /> {t("category.add")}</Button>
        </div>
      </div>
      <ul className="category-list">
        {categories.map((category) => {
          const count = usage(category.id)
          return (
            <li key={category.id} className={`category-row ${category.archived ? "is-archived" : ""}`}>
              <span className="category-row__icon" style={{ background: `${category.color}1f`, color: category.color }}><Icon name={category.icon} size={16} /></span>
              <span className="category-row__name">{t(category.nameKey || category.name) || category.name}</span>
              <span className="category-row__type">{t(`transaction.${category.type}`)}</span>
              <span className="category-row__usage">{count}</span>
              <span className="category-row__actions">
                <button type="button" className="icon-button" onClick={() => actions.moveCategory(category.id, "up")} aria-label={t("category.moveUp")}><Icon name="arrowUp" size={14} /></button>
                <button type="button" className="icon-button" onClick={() => actions.moveCategory(category.id, "down")} aria-label={t("category.moveDown")}><Icon name="arrowDown" size={14} /></button>
                <button type="button" className="icon-button" onClick={() => setEditing(category)} aria-label={t("common.edit")}><Icon name="pencil" size={14} /></button>
                <button type="button" className="icon-button" onClick={() => actions.archiveCategory(category.id, !category.archived)} aria-label={category.archived ? t("category.unarchive") : t("category.archive")}><Icon name="restore" size={14} /></button>
                <button type="button" className="icon-button" onClick={() => requestDelete(category)} aria-label={t("category.delete")}><Icon name="trash" size={14} /></button>
              </span>
            </li>
          )
        })}
      </ul>
      <Modal open={creating} onClose={() => setCreating(false)} title={t("category.add")}>
        {creating && <CategoryEditor onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("category.edit")}>
        {editing && <CategoryEditor category={editing} onClose={() => setEditing(null)} />}
      </Modal>
      <Dialog open={Boolean(deleting)} title={t("category.delete")}
        message={usage(deleting?.id) > 0
          ? `${t("category.inUse", { count: usage(deleting.id) })} ${t("category.reassignFirst")}`
          : t("common.confirm")}
        danger confirmLabel={t("common.delete")}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          if (usage(deleting.id) > 0 && !reassignTo) return
          actions.deleteCategory(deleting.id, reassignTo || "other")
          setDeleting(null)
        }}>
        {usage(deleting?.id) > 0 && (
          <Select label={t("common.category")} value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}
            options={data.categories.filter((c) => c.id !== deleting.id && c.type === deleting.type).map((c) => ({ value: c.id, label: t(c.nameKey || c.name) || c.name }))} />
        )}
      </Dialog>
    </section>
  )
}
