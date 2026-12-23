/**
 * Pure reducer for the budget store. Every action carries fully-built data
 * (ids, timestamps) so this file stays deterministic and easy to test.
 */
import { createDefaultState, SCHEMA_VERSION } from "../lib/schema.js"

export const ACTIONS = {
  HYDRATE: "HYDRATE",
  SET_STORAGE_ERROR: "SET_STORAGE_ERROR",
  SET_STORAGE_AVAILABLE: "SET_STORAGE_AVAILABLE",
  UPDATE_SETTINGS: "UPDATE_SETTINGS",
  COMPLETE_ONBOARDING: "COMPLETE_ONBOARDING",
  ADD_TRANSACTION: "ADD_TRANSACTION",
  ADD_TRANSACTIONS: "ADD_TRANSACTIONS",
  UPDATE_TRANSACTION: "UPDATE_TRANSACTION",
  DELETE_TRANSACTION: "DELETE_TRANSACTION",
  RESTORE_LAST_DELETED: "RESTORE_LAST_DELETED",
  BULK_DELETE: "BULK_DELETE",
  BULK_CATEGORY: "BULK_CATEGORY",
  ADD_CATEGORY: "ADD_CATEGORY",
  UPDATE_CATEGORY: "UPDATE_CATEGORY",
  MOVE_CATEGORY: "MOVE_CATEGORY",
  ARCHIVE_CATEGORY: "ARCHIVE_CATEGORY",
  DELETE_CATEGORY: "DELETE_CATEGORY",
  SET_BUDGET: "SET_BUDGET",
  SET_TOTAL_BUDGET: "SET_TOTAL_BUDGET",
  COPY_BUDGETS: "COPY_BUDGETS",
  ADD_ACCOUNT: "ADD_ACCOUNT",
  UPDATE_ACCOUNT: "UPDATE_ACCOUNT",
  ARCHIVE_ACCOUNT: "ARCHIVE_ACCOUNT",
  ADD_GOAL: "ADD_GOAL",
  UPDATE_GOAL: "UPDATE_GOAL",
  DELETE_GOAL: "DELETE_GOAL",
  CONTRIBUTE_GOAL: "CONTRIBUTE_GOAL",
  WITHDRAW_GOAL: "WITHDRAW_GOAL",
  ADD_RECURRING: "ADD_RECURRING",
  UPDATE_RECURRING: "UPDATE_RECURRING",
  DELETE_RECURRING: "DELETE_RECURRING",
  MARK_GENERATED: "MARK_GENERATED",
  CLEAR_ALL: "CLEAR_ALL",
  IMPORT_STATE: "IMPORT_STATE",
  RESTORE_SNAPSHOT: "RESTORE_SNAPSHOT",
  SET_NOTICE: "SET_NOTICE",
  START_EMPTY: "START_EMPTY",
}

/**
 * @typedef {object} StoreState
 * @property {import("../lib/schema.js").BudgetStateRoot} data
 * @property {boolean} hydrated
 * @property {string|null} storageError
 * @property {boolean} storageAvailable
 * @property {{transaction: import("../lib/schema.js").Transaction, index: number}|null} lastDeleted
 * @property {{data: import("../lib/schema.js").BudgetStateRoot, label: string}|null} lastSnapshot
 * @property {{kind: string, raw?: string|null}|null} notice
 */

/**
 * Build the initial store envelope.
 * @returns {StoreState}
 */
export function createInitialStoreState() {
  return {
    data: createDefaultState(),
    hydrated: false,
    storageError: null,
    storageAvailable: true,
    lastDeleted: null,
    lastSnapshot: null,
    notice: null,
  }
}

/**
 * @param {import("../lib/schema.js").Transaction[]} transactions
 * @returns {import("../lib/schema.js").Transaction[]} new sorted array.
 */
function sorted(transactions) {
  return [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  )
}

/**
 * @param {StoreState} state
 * @param {Partial<import("../lib/schema.js").BudgetStateRoot>} patch
 * @returns {StoreState}
 */
function withData(state, patch) {
  return { ...state, data: { ...state.data, ...patch } }
}

/**
 * Keep a copy of the current data for the undo toast.
 * @param {StoreState} state
 * @param {string} label
 * @returns {StoreState}
 */
function withSnapshot(state, label) {
  return { ...state, lastSnapshot: { data: state.data, label } }
}

/**
 * Store reducer.
 * @param {StoreState} state
 * @param {{type: string, payload?: object}} action
 * @returns {StoreState}
 */
export function reducer(state, action) {
  const { type, payload = {} } = action
  const data = state.data

  switch (type) {
    case ACTIONS.HYDRATE:
      return {
        ...state,
        data: payload.data,
        hydrated: true,
        storageError: payload.storageError ?? state.storageError,
      }

    case ACTIONS.SET_STORAGE_ERROR:
      return { ...state, storageError: payload.error }

    case ACTIONS.SET_STORAGE_AVAILABLE:
      return { ...state, storageAvailable: payload.available }

    case ACTIONS.UPDATE_SETTINGS:
      return withData(state, { settings: { ...data.settings, ...payload.patch } })

    case ACTIONS.COMPLETE_ONBOARDING:
      return withData(state, {
        settings: {
          ...data.settings,
          locale: payload.locale || data.settings.locale,
          currency: payload.currency || data.settings.currency,
          onboardingDone: true,
        },
      })

    case ACTIONS.ADD_TRANSACTION:
      return withData(state, {
        transactions: sorted([...data.transactions, payload.transaction]),
      })

    case ACTIONS.ADD_TRANSACTIONS:
      return withData(state, {
        transactions: sorted([...data.transactions, ...payload.transactions]),
      })

    case ACTIONS.UPDATE_TRANSACTION:
      return withData(state, {
        transactions: sorted(
          data.transactions.map((tx) => (tx.id === payload.id ? { ...tx, ...payload.patch } : tx))
        ),
      })

    case ACTIONS.DELETE_TRANSACTION: {
      const index = data.transactions.findIndex((tx) => tx.id === payload.id)
      if (index === -1) return state
      const transaction = data.transactions[index]
      return {
        ...withData(state, {
          transactions: data.transactions.filter((tx) => tx.id !== payload.id),
        }),
        lastDeleted: { transaction, index },
      }
    }

    case ACTIONS.RESTORE_LAST_DELETED: {
      if (!state.lastDeleted) return state
      const transactions = [...data.transactions]
      transactions.splice(
        Math.min(state.lastDeleted.index, transactions.length),
        0,
        state.lastDeleted.transaction
      )
      return { ...withData(state, { transactions: sorted(transactions) }), lastDeleted: null }
    }

    case ACTIONS.BULK_DELETE: {
      const ids = new Set(payload.ids)
      return withData(withSnapshot(state, "bulk-delete"), {
        transactions: data.transactions.filter((tx) => !ids.has(tx.id)),
      })
    }

    case ACTIONS.BULK_CATEGORY: {
      const ids = new Set(payload.ids)
      return withData(withSnapshot(state, "bulk-category"), {
        transactions: data.transactions.map((tx) =>
          ids.has(tx.id) ? { ...tx, categoryId: payload.categoryId } : tx
        ),
      })
    }

    case ACTIONS.ADD_CATEGORY:
      return withData(state, { categories: [...data.categories, payload.category] })

    case ACTIONS.UPDATE_CATEGORY:
      return withData(state, {
        categories: data.categories.map((category) =>
          category.id === payload.id ? { ...category, ...payload.patch } : category
        ),
      })

    case ACTIONS.MOVE_CATEGORY: {
      const categories = [...data.categories]
      const index = categories.findIndex((category) => category.id === payload.id)
      const target = index + (payload.direction === "up" ? -1 : 1)
      if (index === -1 || target < 0 || target >= categories.length) return state
      ;[categories[index], categories[target]] = [categories[target], categories[index]]
      const reordered = categories.map((category, order) => ({ ...category, order }))
      return withData(state, { categories: reordered })
    }

    case ACTIONS.ARCHIVE_CATEGORY:
      return withData(state, {
        categories: data.categories.map((category) =>
          category.id === payload.id ? { ...category, archived: payload.archived } : category
        ),
      })

    case ACTIONS.DELETE_CATEGORY: {
      const defaults = { ...data.budgets.defaults }
      delete defaults[payload.id]
      const byMonth = Object.fromEntries(
        Object.entries(data.budgets.byMonth).map(([month, limits]) => {
          const next = { ...limits }
          delete next[payload.id]
          return [month, next]
        })
      )
      return withData(state, {
        categories: data.categories.filter((category) => category.id !== payload.id),
        transactions: data.transactions.map((tx) =>
          tx.categoryId === payload.id ? { ...tx, categoryId: payload.reassignTo } : tx
        ),
        budgets: { ...data.budgets, defaults, byMonth },
      })
    }

    case ACTIONS.SET_BUDGET: {
      const budgets = data.budgets
      if (payload.month) {
        const month = { ...(budgets.byMonth[payload.month] || {}) }
        if (payload.limit === null) delete month[payload.categoryId]
        else month[payload.categoryId] = payload.limit
        return withData(state, {
          budgets: { ...budgets, byMonth: { ...budgets.byMonth, [payload.month]: month } },
        })
      }
      const defaults = { ...budgets.defaults }
      if (payload.limit === null) delete defaults[payload.categoryId]
      else defaults[payload.categoryId] = payload.limit
      return withData(state, { budgets: { ...budgets, defaults } })
    }

    case ACTIONS.SET_TOTAL_BUDGET: {
      const total = data.budgets.total
      if (payload.month) {
        const byMonth = { ...total.byMonth }
        if (payload.limit === null) delete byMonth[payload.month]
        else byMonth[payload.month] = payload.limit
        return withData(state, {
          budgets: { ...data.budgets, total: { ...total, byMonth } },
        })
      }
      return withData(state, {
        budgets: { ...data.budgets, total: { ...total, default: payload.limit } },
      })
    }

    case ACTIONS.COPY_BUDGETS:
      return withData(state, {
        budgets: {
          ...data.budgets,
          byMonth: {
            ...data.budgets.byMonth,
            [payload.toMonth]: { ...(data.budgets.byMonth[payload.fromMonth] || {}) },
          },
          total: {
            ...data.budgets.total,
            byMonth: {
              ...data.budgets.total.byMonth,
              [payload.toMonth]: data.budgets.total.byMonth[payload.fromMonth] ?? null,
            },
          },
        },
      })

    case ACTIONS.ADD_ACCOUNT:
      return withData(state, { accounts: [...data.accounts, payload.account] })

    case ACTIONS.UPDATE_ACCOUNT:
      return withData(state, {
        accounts: data.accounts.map((account) =>
          account.id === payload.id ? { ...account, ...payload.patch } : account
        ),
      })

    case ACTIONS.ARCHIVE_ACCOUNT:
      return withData(state, {
        accounts: data.accounts.map((account) =>
          account.id === payload.id ? { ...account, archived: payload.archived } : account
        ),
      })

    case ACTIONS.ADD_GOAL:
      return withData(state, { goals: [...data.goals, payload.goal] })

    case ACTIONS.UPDATE_GOAL:
      return withData(state, {
        goals: data.goals.map((goal) =>
          goal.id === payload.id ? { ...goal, ...payload.patch } : goal
        ),
      })

    case ACTIONS.DELETE_GOAL:
      return withData(state, { goals: data.goals.filter((goal) => goal.id !== payload.id) })

    case ACTIONS.CONTRIBUTE_GOAL:
      return withData(state, {
        goals: data.goals.map((goal) =>
          goal.id === payload.id
            ? {
                ...goal,
                saved: goal.saved + payload.amount,
                contributions: [...goal.contributions, payload.contribution],
              }
            : goal
        ),
      })

    case ACTIONS.WITHDRAW_GOAL:
      return withData(state, {
        goals: data.goals.map((goal) =>
          goal.id === payload.id
            ? {
                ...goal,
                saved: Math.max(0, goal.saved - payload.amount),
                contributions: [...goal.contributions, payload.contribution],
              }
            : goal
        ),
      })

    case ACTIONS.ADD_RECURRING:
      return withData(state, { recurring: [...data.recurring, payload.rule] })

    case ACTIONS.UPDATE_RECURRING:
      return withData(state, {
        recurring: data.recurring.map((rule) =>
          rule.id === payload.id ? { ...rule, ...payload.patch } : rule
        ),
      })

    case ACTIONS.DELETE_RECURRING:
      return withData(state, {
        recurring: data.recurring.filter((rule) => rule.id !== payload.id),
      })

    case ACTIONS.MARK_GENERATED:
      return withData(state, {
        recurring: data.recurring.map((rule) =>
          rule.id === payload.id ? { ...rule, lastGeneratedDate: payload.date } : rule
        ),
      })

    case ACTIONS.START_EMPTY: {
      const fresh = createDefaultState()
      return {
        ...state,
        data: {
          ...fresh,
          version: SCHEMA_VERSION,
          settings: {
            ...fresh.settings,
            locale: data.settings.locale,
            currency: data.settings.currency,
            firstDayOfWeek: data.settings.firstDayOfWeek,
            csvSeparator: data.settings.csvSeparator,
            theme: data.settings.theme,
            onboardingDone: true,
            workspace: "user",
            tourDone: data.settings.tourDone,
            demoMonth: null,
          },
        },
        lastDeleted: null,
        lastSnapshot: null,
      }
    }

    case ACTIONS.CLEAR_ALL: {
      const fresh = createDefaultState()
      const preserved = payload.preserveSettings === false
        ? fresh.settings
        : { ...fresh.settings, ...data.settings, workspace: "user", onboardingDone: true, demoMonth: null }
      return {
        ...withSnapshot(state, "clear-all"),
        data: { ...fresh, version: SCHEMA_VERSION, settings: preserved },
        lastDeleted: null,
      }
    }

    case ACTIONS.IMPORT_STATE: {
      if (payload.mode === "replace") {
        const imported = {
          ...payload.data,
          settings: {
            ...payload.data.settings,
            workspace: "user",
            onboardingDone: true,
            demoMonth: null,
          },
        }
        return { ...withSnapshot(state, "import-replace"), data: imported, lastDeleted: null }
      }
      const byId = new Map(data.transactions.map((tx) => [tx.id, tx]))
      for (const tx of payload.data.transactions) if (!byId.has(tx.id)) byId.set(tx.id, tx)
      const categories = [...data.categories]
      for (const category of payload.data.categories) {
        if (!categories.some((existing) => existing.id === category.id)) categories.push(category)
      }
      const accounts = [...data.accounts]
      for (const account of payload.data.accounts) {
        if (!accounts.some((existing) => existing.id === account.id)) accounts.push(account)
      }
      return withData(withSnapshot(state, "import-merge"), {
        transactions: sorted([...byId.values()]),
        categories,
        accounts,
        goals: [...data.goals, ...payload.data.goals],
        recurring: [...data.recurring, ...payload.data.recurring],
        settings: { ...data.settings, workspace: "user", onboardingDone: true, demoMonth: null },
      })
    }

    case ACTIONS.RESTORE_SNAPSHOT: {
      if (!state.lastSnapshot) return state
      return {
        ...state,
        data: state.lastSnapshot.data,
        lastSnapshot: null,
      }
    }

    case ACTIONS.SET_NOTICE:
      return { ...state, notice: payload.notice ?? null }

    default:
      return state
  }
}

export default reducer
