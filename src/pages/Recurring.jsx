/** Recurring rules and the next 30 days of occurrences. */
import { useMemo, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { money, date } from "../lib/i18n.js"
import { todayLocal } from "../lib/dates.js"
import { upcomingOccurrences } from "../lib/recurring.js"
import { Button } from "../ui/Button.jsx"
import { Modal } from "../ui/Modal.jsx"
import { Dialog } from "../ui/Dialog.jsx"
import { Input } from "../ui/Input.jsx"
import { Select } from "../ui/Select.jsx"
import { MoneyInput } from "../ui/MoneyInput.jsx"
import { EmptyState } from "../ui/EmptyState.jsx"
import { Icon } from "../ui/Icon.jsx"

const FREQUENCIES = ["weekly", "monthly", "yearly"]

function RuleEditor({ rule, onClose }) {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const [type, setType] = useState(rule?.type || "expense")
  const [amount, setAmount] = useState(rule?.amount || 0)
  const [categoryId, setCategoryId] = useState(rule?.categoryId || data.categories.find((c) => c.type === "expense")?.id || "")
  const [accountId, setAccountId] = useState(rule?.accountId || data.accounts[0]?.id || "")
  const [note, setNote] = useState(rule?.note || "")
  const [frequency, setFrequency] = useState(rule?.frequency || "monthly")
  const [startDate, setStartDate] = useState(rule?.startDate || todayLocal())
  const [endDate, setEndDate] = useState(rule?.endDate || "")
  const categories = data.categories.filter((c) => c.type === type)
  const save = (event) => {
    event.preventDefault()
    if (!(amount > 0)) return
    const payload = { type, amount, categoryId, accountId, note, frequency, startDate }
    if (endDate) payload.endDate = endDate
    if (rule) actions.updateRecurring(rule.id, payload)
    else actions.addRecurring(payload)
    onClose()
  }
  return (
    <form className="tx-form" onSubmit={save}>
      <Select label={t("common.type")} value={type} onChange={(e) => { setType(e.target.value); setCategoryId("") }}
        options={[{ value: "expense", label: t("transaction.expense") }, { value: "income", label: t("transaction.income") }]} />
      <MoneyInput label={t("common.amount")} value={amount} onChange={setAmount} currency={data.settings.currency} />
      <Select label={t("common.category")} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
        options={categories.map((c) => ({ value: c.id, label: t(c.nameKey || c.name) || c.name }))} />
      <Select label={t("common.account")} value={accountId} onChange={(e) => setAccountId(e.target.value)}
        options={data.accounts.map((a) => ({ value: a.id, label: t(a.nameKey || a.name) || a.name }))} />
      <Input label={t("common.note")} value={note} onChange={(e) => setNote(e.target.value)} />
      <Select label={t("transaction.frequency")} value={frequency} onChange={(e) => setFrequency(e.target.value)}
        options={FREQUENCIES.map((f) => ({ value: f, label: t(`transaction.${f}`) }))} />
      <Input label={t("common.date")} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      <Input label={t("transaction.endDate")} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}

export default function Recurring() {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const today = todayLocal()
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const upcoming = useMemo(() => data.recurring
    .flatMap((rule) => upcomingOccurrences(rule, today, 30).map((day) => ({ rule, day })))
    .sort((a, b) => a.day.localeCompare(b.day)), [data.recurring, today])

  return (
    <section className="page-stack">
      <div className="quiet-page__head quiet-page__head--row">
        <h1 className="page-title">{t("recurring.title")}</h1>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} /> {t("recurring.add")}</Button>
      </div>
      {data.recurring.length === 0 ? (
        <EmptyState title={t("recurring.empty")} actionLabel={t("recurring.add")} onAction={() => setCreating(true)} />
      ) : (
        <ul className="rule-list">
          {data.recurring.map((rule) => (
            <li key={rule.id} className="rule-row">
              <span className="rule-row__icon"><Icon name="repeat" size={16} /></span>
              <span className="rule-row__info">
                <span className="rule-row__note">{rule.note || t("common.note")}</span>
                <span className="rule-row__meta">{t(`transaction.${rule.frequency}`)} · {date(rule.startDate)}</span>
              </span>
              <span className="numeric">{money(rule.amount, data.settings.currency)}</span>
              <button type="button" className="icon-button" onClick={() => setEditing(rule)} aria-label={t("common.edit")}><Icon name="pencil" size={14} /></button>
              <button type="button" className="icon-button" onClick={() => setDeleting(rule)} aria-label={t("common.delete")}><Icon name="trash" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <section className="panel">
        <h2 className="panel__title">{t("recurring.next30")}</h2>
        {upcoming.length === 0 ? <p className="panel__hint">{t("recurring.none")}</p> : (
          <ul className="aside-list">
            {upcoming.map(({ rule, day }) => (
              <li key={`${rule.id}-${day}`} className="aside-list__item">
                <span>{rule.note || t("common.note")}</span>
                <span>{date(day)}</span>
                <span className="numeric">{money(rule.amount, data.settings.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Modal open={creating} onClose={() => setCreating(false)} title={t("recurring.add")}>
        {creating && <RuleEditor onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("common.edit")}>
        {editing && <RuleEditor rule={editing} onClose={() => setEditing(null)} />}
      </Modal>
      <Dialog open={Boolean(deleting)} title={t("common.delete")} message={deleting?.note || t("common.confirm")} danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => { actions.deleteRecurring(deleting.id); setDeleting(null) }} />
    </section>
  )
}
