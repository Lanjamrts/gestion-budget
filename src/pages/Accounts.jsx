/** Accounts: balances, net worth, creation and archiving. */
import { useMemo, useState } from "react"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { useT } from "../store/I18nContext.jsx"
import { money } from "../lib/i18n.js"
import { accountBalances, netWorth } from "../lib/stats.js"
import { Button } from "../ui/Button.jsx"
import { Modal } from "../ui/Modal.jsx"
import { Input } from "../ui/Input.jsx"
import { MoneyInput } from "../ui/MoneyInput.jsx"
import { Select } from "../ui/Select.jsx"
import { Icon } from "../ui/Icon.jsx"
import { EmptyState } from "../ui/EmptyState.jsx"

const ACCOUNT_TYPES = ["cash", "bank", "mobile-money", "savings", "card"]

function AccountEditor({ account, onClose }) {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const [name, setName] = useState(account?.name || "")
  const [type, setType] = useState(account?.type || "bank")
  const [openingBalance, setOpeningBalance] = useState(account?.openingBalance || 0)
  const save = (event) => {
    event.preventDefault()
    if (!name.trim()) return
    const payload = { name: name.trim(), type, openingBalance }
    if (account) actions.updateAccount(account.id, payload)
    else actions.addAccount(payload)
    onClose()
  }
  return (
    <form className="tx-form" onSubmit={save}>
      <Input label={t("common.name")} value={name} onChange={(e) => setName(e.target.value)} />
      <Select label={t("common.type")} value={type} onChange={(e) => setType(e.target.value)}
        options={ACCOUNT_TYPES.map((value) => ({ value, label: t(`account.${value}`) }))} />
      <MoneyInput label={t("account.openingBalance")} value={openingBalance} onChange={setOpeningBalance} currency={data.settings.currency} />
      <div className="form-actions">
        <Button variant="ghost" type="button" onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" type="submit">{t("common.save")}</Button>
      </div>
    </form>
  )
}

export default function Accounts() {
  const { data, actions } = useBudgetStore()
  const t = useT()
  const currency = data.settings.currency
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const balances = useMemo(() => accountBalances(data.accounts, data.transactions), [data.accounts, data.transactions])
  const worth = useMemo(() => netWorth(data.accounts, data.transactions), [data.accounts, data.transactions])
  const accounts = data.accounts.filter((account) => showArchived || !account.archived)

  return (
    <section className="page-stack">
      <div className="quiet-page__head quiet-page__head--row">
        <h1 className="page-title">{t("account.manage")}</h1>
        <div className="panel__tools">
          <label className="checkbox checkbox--compact"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />{t("category.showArchived")}</label>
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} /> {t("account.add")}</Button>
        </div>
      </div>
      <div className="networth-card">
        <span className="networth-card__label">{t("summary.netWorth")}</span>
        <span className="networth-card__value">{money(worth, currency)}</span>
      </div>
      {accounts.length === 0 ? (
        <EmptyState title={t("account.empty")} actionLabel={t("account.add")} onAction={() => setCreating(true)} />
      ) : (
        <ul className="account-list">
          {accounts.map((account) => (
            <li key={account.id} className="account-row">
              <span className="account-row__icon"><Icon name="creditCard" size={18} /></span>
              <span className="account-row__info">
                <span className="account-row__name">{t(account.nameKey || account.name) || account.name}</span>
                <span className="account-row__meta">{t(`account.${account.type}`)}{account.archived ? ` · ${t("account.archived")}` : ""}</span>
              </span>
              <span className="account-row__balance numeric">{money(balances[account.id] || 0, currency)}</span>
              <button type="button" className="icon-button" onClick={() => setEditing(account)} aria-label={t("common.edit")}><Icon name="pencil" size={14} /></button>
              <button type="button" className="icon-button" onClick={() => actions.archiveAccount(account.id, !account.archived)} aria-label={account.archived ? t("category.unarchive") : t("category.archive")}><Icon name="restore" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title={t("account.add")}>
        {creating && <AccountEditor onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("account.edit")}>
        {editing && <AccountEditor account={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </section>
  )
}
