/** Transactions page: search, filters, sorting, bulk actions, pagination. */
import { useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useBudgetStore } from "../store/budgetStore.jsx"
import { usePeriodTransactions } from "../hooks/useScoped.js"
import { useT } from "../store/I18nContext.jsx"
import { money, date } from "../lib/i18n.js"
import { toMinor, formatSigned } from "../lib/money.js"
import { isToday, isYesterday } from "../lib/dates.js"
import { Button } from "../ui/Button.jsx"
import { Modal } from "../ui/Modal.jsx"
import { Dialog } from "../ui/Dialog.jsx"
import { EmptyState } from "../ui/EmptyState.jsx"
import { Select } from "../ui/Select.jsx"
import { Input } from "../ui/Input.jsx"
import { Icon } from "../ui/Icon.jsx"
import { useToast } from "../ui/Toast.jsx"
import TransactionForm from "../components/TransactionForm.jsx"
import TransactionRow from "../components/TransactionRow.jsx"
import VirtualList from "../components/VirtualList.jsx"

const PAGE = 50

/** @param {{openForm: () => void, searchRef: import("react").RefObject}} props */
export default function Transactions({ openForm, searchRef }) {
  const { data, actions } = useBudgetStore()
  const transactions = usePeriodTransactions()
  const t = useT()
  const currency = data.settings.currency
  const { notify } = useToast()
  const [search, setSearch] = useState("")
  const [type, setType] = useState("all")
  const [categoryIds, setCategoryIds] = useState([])
  const [accountId, setAccountId] = useState("all")
  const [min, setMin] = useState("")
  const [max, setMax] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [sort, setSort] = useState("newest")
  const [visible, setVisible] = useState(PAGE)
  const [selected, setSelected] = useState(new Set())
  const [selecting, setSelecting] = useState(false)

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target
      const typing = target instanceof HTMLElement && (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable
      )
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === "x" || event.key === "X") {
        event.preventDefault()
        setSelecting((value) => !value)
      } else if (event.key === "Escape") {
        setSelecting(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    const onSearch = (event) => {
      const value = event.detail?.query
      if (typeof value === "string") setSearch(value)
    }
    window.addEventListener("marge:search-transactions", onSearch)
    return () => window.removeEventListener("marge:search-transactions", onSearch)
  }, [])
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [bulkConfirm, setBulkConfirm] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const localSearch = useRef(null)

  useEffect(() => {
    const focus = () => (localSearch.current || searchRef?.current)?.focus()
    globalThis.addEventListener?.("budget:search", focus)
    return () => globalThis.removeEventListener?.("budget:search", focus)
  }, [searchRef])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const minMinor = min ? toMinor(min, currency) : null
    const maxMinor = max ? toMinor(max, currency) : null
    return transactions
      .filter((tx) => {
        if (type !== "all" && tx.type !== type) return false
        if (categoryIds.length && !categoryIds.includes(tx.categoryId)) return false
        if (accountId !== "all" && tx.accountId !== accountId) return false
        if (minMinor !== null && tx.amount < minMinor) return false
        if (maxMinor !== null && tx.amount > maxMinor) return false
        if (from && tx.date < from) return false
        if (to && tx.date > to) return false
        if (term) {
          const category = data.categories.find((c) => c.id === tx.categoryId)
          const name = (t(category?.nameKey || category?.name) || category?.name || "").toLowerCase()
          if (!tx.note.toLowerCase().includes(term) && !name.includes(term) && !money(tx.amount, currency).toLowerCase().includes(term)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (sort === "oldest") return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
        if (sort === "highest") return b.amount - a.amount
        if (sort === "lowest") return a.amount - b.amount
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      })
  }, [transactions, type, categoryIds, accountId, min, max, from, to, search, sort, data.categories, currency, t])

  const shown = filtered.slice(0, visible)
  const groups = useMemo(() => {
    const result = []
    let current = null
    let running = 0
    let items = []
    for (const tx of shown) {
      if (current !== tx.date) {
        if (current !== null) result.push({ date: current, items, subtotal: running })
        current = tx.date
        items = []
        running = 0
      }
      items.push(tx)
      running += tx.type === "expense" ? -tx.amount : tx.type === "income" ? tx.amount : 0
    }
    if (current !== null) result.push({ date: current, items, subtotal: running })
    return result
  }, [shown])

  const rows = useMemo(() => groups.flatMap((group) => [
    { kind: "head", key: `head-${group.date}`, date: group.date, subtotal: group.subtotal },
    ...group.items.map((tx) => ({ kind: "tx", key: tx.id, tx })),
  ]), [groups])

  const toggleCategory = (id) => setCategoryIds((current) =>
    current.includes(id) ? current.filter((value) => value !== id) : [...current, id])

  const toggleSelect = (id) => setSelected((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const deleteOne = (id) => {
    actions.deleteTransaction(id)
    notify(t("transaction.deleted"), { actionLabel: t("common.undo"), onAction: actions.restoreLastDeleted })
  }

  const clearFilters = () => {
    setSearch(""); setType("all"); setCategoryIds([]); setAccountId("all")
    setMin(""); setMax(""); setFrom(""); setTo("")
  }

  const openDetail = (id) => {
    const doc = globalThis.document
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (doc?.startViewTransition && !reduced) {
      doc.startViewTransition(() => flushSync(() => setDetailId(id)))
    } else {
      setDetailId(id)
    }
  }

  const detail = filtered.find((tx) => tx.id === detailId) || null
  const duplicate = (tx) => {
    const note = tx.note ? `${tx.note} (${t("common.duplicate")})` : t("common.duplicate")
    if (tx.type === "transfer") {
      actions.addTransfer({ fromAccountId: tx.accountId, toAccountId: data.accounts.find((a) => a.id !== tx.accountId)?.id || tx.accountId, amount: tx.amount, date: tx.date, note })
    } else {
      actions.addTransaction({ type: tx.type, amount: tx.amount, categoryId: tx.categoryId, accountId: tx.accountId, date: tx.date, note })
    }
  }

  return (
    <div className="quiet-page transactions-page">
      <div className="transactions-page__head">
        <div className="transactions-page__title">
          <p className="micro-label">{t("transaction.countLabel", { count: filtered.length })}</p>
          <h1 className="page-title">{t("nav.transactions")}</h1>
        </div>
        <div className="transactions-page__tools">
          <input ref={localSearch} type="search" className="field__input search" value={search}
            placeholder={t("transaction.searchPlaceholder")} aria-label={t("common.search")}
            onChange={(e) => setSearch(e.target.value)} />
          <Button variant="ghost" size="sm" onClick={() => setShowFilters((v) => !v)}>
            <Icon name="filter" size={14} /> {t("common.filters")}
          </Button>
          <Button variant="ghost" size="sm" aria-pressed={selecting} onClick={() => setSelecting((value) => !value)}>
            <Icon name="check" size={14} /> {t("transaction.selectMode")}
          </Button>
          <Button variant="primary" size="sm" onClick={openForm}><Icon name="plus" size={14} /> {t("transaction.add")}</Button>
        </div>
      </div>

      {showFilters && (
        <div className="filters">
          <Select label={t("transaction.typeFilter")} value={type} onChange={(e) => setType(e.target.value)}
            options={[{ value: "all", label: t("common.all") }, { value: "expense", label: t("transaction.expense") }, { value: "income", label: t("transaction.income") }, { value: "transfer", label: t("transaction.transfer") }]} />
          <Select label={t("transaction.accountFilter")} value={accountId} onChange={(e) => setAccountId(e.target.value)}
            options={[{ value: "all", label: t("common.all") }, ...data.accounts.map((a) => ({ value: a.id, label: t(a.nameKey || a.name) || a.name }))]} />
          <Select label={t("a11y.sort")} value={sort} onChange={(e) => setSort(e.target.value)}
            options={["newest", "oldest", "highest", "lowest"].map((v) => ({ value: v, label: t(`transaction.sort${v[0].toUpperCase()}${v.slice(1)}`) }))} />
          <Input label={t("transaction.minAmount")} value={min} onChange={(e) => setMin(e.target.value)} inputMode="decimal" />
          <Input label={t("transaction.maxAmount")} value={max} onChange={(e) => setMax(e.target.value)} inputMode="decimal" />
          <Input label={t("transaction.dateFrom")} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label={t("transaction.dateTo")} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <div className="filters__categories">
            <span className="field__label">{t("transaction.categoryFilter")}</span>
            {data.categories.map((category) => (
              <label key={category.id} className="checkbox checkbox--compact">
                <input type="checkbox" checked={categoryIds.includes(category.id)} onChange={() => toggleCategory(category.id)} />
                {t(category.nameKey || category.name) || category.name}
              </label>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={clearFilters}>{t("transaction.clearFilters")}</Button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span>{t("transaction.selected", { count: selected.size })}</span>
          <Select label="" value="" onChange={(e) => {
            if (!e.target.value) return
            const ids = [...selected]
            actions.bulkCategory(ids, e.target.value)
            setSelected(new Set())
            notify(t("transaction.bulkUpdated", { count: ids.length }), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
          }}
            options={[{ value: "", label: t("transaction.bulkCategory") }, ...data.categories.map((c) => ({ value: c.id, label: t(c.nameKey || c.name) || c.name }))]} />
          <Button variant="danger" size="sm" onClick={() => setBulkConfirm(true)}><Icon name="trash" size={14} /> {t("transaction.bulkDelete")}</Button>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>{t("common.cancel")}</Button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title={t(transactions.length === 0 ? "transaction.noTransactions" : "transaction.noResults")}
          hint={t(transactions.length === 0 ? "transaction.noTransactionsHint" : "transaction.noResultsHint")}
          actionLabel={t(transactions.length === 0 ? "transaction.add" : "common.reset")}
          onAction={transactions.length === 0 ? openForm : clearFilters}
        />
      ) : (
        <div className={`transactions-layout ${detail ? "has-detail" : ""}`}>
          <div className="transactions-main">
            <p className="transactions-page__count">{t("transaction.showing", { shown: shown.length, total: filtered.length })}</p>
            {selecting && (
              <label className="checkbox checkbox--compact transactions-page__all">
                <input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0}
                  onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((tx) => tx.id)) : new Set())} />
                {t("a11y.selectAll")}
              </label>
            )}
            <VirtualList
              className="tx-groups"
              ariaLabel={t("nav.transactions")}
              rows={rows}
              height={620}
              rowKey={(row) => row.key}
              rowHeight={(row) => (row.kind === "head" ? 44 : 66)}
              renderRow={(row) => (
                row.kind === "head" ? (
                  <div className="tx-group__head">
                    <span>{isToday(row.date) ? t("common.today") : isYesterday(row.date) ? t("common.yesterday") : date(row.date)}</span>
                    <span className="numeric">{t("transaction.subtotal")} {money(row.subtotal, currency)}</span>
                  </div>
                ) : (
                  <ul className="tx-list">
                    <TransactionRow transaction={row.tx} selected={selected.has(row.tx.id)} selecting={selecting}
                      active={detailId === row.tx.id}
                      onToggle={() => toggleSelect(row.tx.id)}
                      onOpen={(event) => {
                        if (event?.shiftKey) {
                          setSelecting(true)
                          toggleSelect(row.tx.id)
                        } else {
                          openDetail(row.tx.id)
                        }
                      }}
                      onEdit={() => setEditing(row.tx)}
                      onDuplicate={() => duplicate(row.tx)}
                      onDelete={() => { deleteOne(row.tx.id); if (detailId === row.tx.id) setDetailId(null) }} />
                  </ul>
                )
              )}
            />
            {visible < filtered.length && (
              <Button variant="ghost" onClick={() => setVisible((v) => v + PAGE)}>{t("common.showMore")}</Button>
            )}
          </div>
          {detail && (() => {
            const category = data.categories.find((item) => item.id === detail.categoryId) || {}
            const account = data.accounts.find((item) => item.id === detail.accountId)
            return (
              <aside className="tx-detail" aria-label={t("transaction.details")}>
                <div className="tx-detail__head">
                  <span className="micro-label">{t("transaction.details")}</span>
                  <button type="button" className="icon-button" onClick={() => setDetailId(null)} aria-label={t("common.close")}>
                    <Icon name="x" size={16} />
                  </button>
                </div>
                <p className={`tx-detail__amount ${detail.type === "income" ? "is-income" : ""}`}>
                  {formatSigned(detail.amount, detail.type, currency, data.settings.locale === "fr" ? "fr-FR" : "en-GB", detail.transferDirection)}
                </p>
                <p className="tx-detail__note">{detail.note || t(category.nameKey || category.name) || category.name}</p>
                <dl className="tx-detail__meta">
                  <dt>{t("common.category")}</dt>
                  <dd>{t(category.nameKey || category.name) || category.name}</dd>
                  <dt>{t("common.account")}</dt>
                  <dd>{account ? t(account.nameKey || account.name) || account.name : "—"}</dd>
                  <dt>{t("common.date")}</dt>
                  <dd>{date(detail.date)}</dd>
                </dl>
                <div className="tx-detail__actions">
                  <Button size="sm" onClick={() => setEditing(detail)}><Icon name="pencil" size={13} /> {t("common.edit")}</Button>
                  <Button size="sm" variant="ghost" onClick={() => duplicate(detail)}><Icon name="copy" size={13} /> {t("common.duplicate")}</Button>
                  <Button size="sm" variant="danger" onClick={() => { deleteOne(detail.id); setDetailId(null) }}><Icon name="trash" size={13} /> {t("common.delete")}</Button>
                </div>
              </aside>
            )
          })()}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t("transaction.edit")}>
        {editing && <TransactionForm transaction={editing} onClose={() => setEditing(null)} />}
      </Modal>
      <Dialog open={bulkConfirm} title={t("common.confirm")}
        message={t("transaction.deleteConfirm", { count: selected.size })} danger
        confirmLabel={t("common.delete")}
        onCancel={() => setBulkConfirm(false)}
        onConfirm={() => {
          actions.bulkDelete([...selected])
          setSelected(new Set())
          setBulkConfirm(false)
          notify(t("transaction.deleted"), { actionLabel: t("common.undo"), onAction: actions.restoreSnapshot, duration: 8000 })
        }} />
    </div>
  )
}
