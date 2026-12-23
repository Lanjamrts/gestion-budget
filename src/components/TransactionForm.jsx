/** Add/edit transaction form. Supports transfers and recurring rules. */
import { useMemo, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { todayLocal } from "../lib/dates.js"
import { Button } from "../ui/Button.jsx"
import { Input } from "../ui/Input.jsx"
import { Select } from "../ui/Select.jsx"
import { MoneyInput } from "../ui/MoneyInput.jsx"
import { createId } from "../lib/id.js"

const TYPES = ["expense", "income", "transfer"]
const FREQUENCIES = ["weekly", "monthly", "yearly"]

/** @param {{transaction?: import("../lib/schema.js").Transaction, onClose: () => void}} props */
export default function TransactionForm({ transaction, onClose }) {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const currency = data.settings.currency
  const [type, setType] = useState(transaction?.type || "expense")
  const [amount, setAmount] = useState(transaction?.amount || 0)
  const [categoryId, setCategoryId] = useState(transaction?.categoryId || "")
  const [accountId, setAccountId] = useState(transaction?.accountId || data.accounts[0]?.id || "")
  const [toAccountId, setToAccountId] = useState(data.accounts[1]?.id || data.accounts[0]?.id || "")
  const [date, setDate] = useState(transaction?.date || todayLocal())
  const [note, setNote] = useState(transaction?.note || "")
  const [recurring, setRecurring] = useState(Boolean(transaction?.recurringId))
  const [frequency, setFrequency] = useState("monthly")
  const [endDate, setEndDate] = useState("")
  const [errors, setErrors] = useState({})

  const categories = useMemo(() => data.categories.filter((c) => c.type === type && !c.archived), [data.categories, type])
  const accounts = data.accounts.filter((a) => !a.archived)
  const activeCategory = categoryId && categories.some((c) => c.id === categoryId) ? categoryId : categories[0]?.id || ""

  const validate = () => {
    const next = {}
    if (!Number.isSafeInteger(amount) || amount <= 0) next.amount = t("validation.amountPositive")
    if (!activeCategory && type !== "transfer") next.category = t("validation.categoryRequired")
    if (!date) next.date = t("validation.dateRequired")
    if (type === "transfer" && accountId === toAccountId) next.account = t("validation.differentAccounts")
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const save = (event) => {
    event.preventDefault()
    if (!validate()) return
    if (type === "transfer") {
      actions.addTransfer({ fromAccountId: accountId, toAccountId, amount, date, note })
      onClose()
      return
    }
    const rulePayload = {
      type, amount, categoryId: activeCategory, accountId, note,
      frequency, startDate: date,
      ...(endDate ? { endDate } : {}),
    }
    if (transaction) {
      actions.updateTransaction(transaction.id, { type, amount, categoryId: activeCategory, accountId, date, note })
      if (transaction.recurringId) {
        if (recurring) actions.updateRecurring(transaction.recurringId, rulePayload)
        else actions.deleteRecurring(transaction.recurringId)
      } else if (recurring) {
        const ruleId = createId("rec")
        actions.updateTransaction(transaction.id, { recurringId: ruleId })
        actions.addRecurring({ ...rulePayload, id: ruleId, lastGeneratedDate: date })
      }
    } else {
      const ruleId = recurring ? createId("rec") : undefined
      actions.addTransaction({
        type, amount, categoryId: activeCategory, accountId, date, note,
        ...(ruleId ? { recurringId: ruleId } : {}),
      })
      if (ruleId) actions.addRecurring({ ...rulePayload, id: ruleId, lastGeneratedDate: date })
    }
    onClose()
  }

  return (
    <form className="tx-form" onSubmit={save} noValidate>
      <div className="segmented segmented--wide" role="group" aria-label={t("common.type")}>
        {TYPES.map((value) => (
          <button type="button" key={value} className={`segmented__item ${type === value ? "is-active" : ""}`}
            aria-pressed={type === value}
            onClick={() => { setType(value); setCategoryId("") }}>
            {t(`transaction.${value}`)}
          </button>
        ))}
      </div>
      <MoneyInput label={t("common.amount")} value={amount} onChange={setAmount} currency={currency} error={errors.amount} />
      {type !== "transfer" && (
        <Select label={t("common.category")} value={activeCategory} error={errors.category}
          onChange={(e) => setCategoryId(e.target.value)}
          options={categories.map((c) => ({ value: c.id, label: t(c.nameKey || c.name) || c.name }))} />
      )}
      <Select label={type === "transfer" ? t("transaction.fromAccount") : t("common.account")} value={accountId}
        onChange={(e) => setAccountId(e.target.value)}
        options={accounts.map((a) => ({ value: a.id, label: t(a.nameKey || a.name) || a.name }))} />
      {type === "transfer" && (
        <Select label={t("transaction.toAccount")} value={toAccountId} error={errors.account}
          onChange={(e) => setToAccountId(e.target.value)}
          options={accounts.map((a) => ({ value: a.id, label: t(a.nameKey || a.name) || a.name }))} />
      )}
      <Input label={t("common.date")} type="date" value={date} error={errors.date} onChange={(e) => setDate(e.target.value)} />
      <Input label={t("common.note")} value={note} placeholder={t("common.optional")} onChange={(e) => setNote(e.target.value)} />
      {type !== "transfer" && (
        <div className="tx-form__recurring">
          <label className="checkbox">
            <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} />
            {t("transaction.recurring")}
          </label>
          {recurring && (
            <div className="tx-form__recurring-fields">
              <Select label={t("transaction.frequency")} value={frequency} onChange={(e) => setFrequency(e.target.value)}
                options={FREQUENCIES.map((f) => ({ value: f, label: t(`transaction.${f}`) }))} />
              <Input label={t("transaction.endDate")} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          )}
        </div>
      )}
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}
