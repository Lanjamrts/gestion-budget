/** One transaction row with selection and row actions. */
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { formatSigned } from "../lib/money.js"
import { IconButton } from "../ui/IconButton.jsx"
import { Icon } from "../ui/Icon.jsx"

/** @param {{transaction: object, selected: boolean, selecting?: boolean, active?: boolean, onToggle: () => void, onOpen?: (event: import("react").MouseEvent) => void, onEdit: () => void, onDuplicate: () => void, onDelete: () => void}} props */
export default function TransactionRow({ transaction, selected, selecting = false, active = false, onToggle, onOpen, onEdit, onDuplicate, onDelete }) {
  const { data } = useBudgetStore()
  const t = useT()
  const category = data.categories.find((c) => c.id === transaction.categoryId) || {}
  const account = data.accounts.find((a) => a.id === transaction.accountId)
  const isExpense = transaction.type === "expense"
  const signedAmount = formatSigned(
    transaction.amount,
    transaction.type,
    data.settings.currency,
    data.settings.locale === "fr" ? "fr-FR" : "en-GB",
    transaction.transferDirection
  )

  return (
    <li className={`tx-row ${selected ? "is-selected" : ""} ${active ? "is-open" : ""}`}>
      {(selecting || selected) && (
        <label className="tx-row__check">
          <input type="checkbox" checked={selected} onChange={onToggle}
            aria-label={`${t("common.select")} ${transaction.note || category.name}`} />
        </label>
      )}
      <span className="tx-row__icon" style={{ background: `${category.color || "#767A99"}1f`, color: category.color }}>
        <Icon name={category.icon || "package"} size={16} />
      </span>
      <button type="button" className="tx-row__open" onClick={onOpen}>
        <span className="tx-row__note">{transaction.note || t(category.nameKey || category.name) || category.name}</span>
        <span className="tx-row__meta">
          {t(category.nameKey || category.name) || category.name}
          {account ? ` · ${t(account.nameKey || account.name) || account.name}` : ""}
          {transaction.recurringId ? ` · ${t("transaction.recurringBadge")}` : ""}
        </span>
      </button>
      <span className={`tx-row__amount numeric ${isExpense ? "tx-row__amount--expense" : "tx-row__amount--income"}`}>
        {signedAmount}
      </span>
      <span className="tx-row__actions">
        <IconButton name="pencil" label={t("a11y.editTransaction")} size={14} onClick={onEdit} />
        <IconButton name="copy" label={t("common.duplicate")} size={14} onClick={onDuplicate} />
        <IconButton name="trash" label={t("a11y.deleteTransaction")} size={14} onClick={onDelete} />
      </span>
    </li>
  )
}
