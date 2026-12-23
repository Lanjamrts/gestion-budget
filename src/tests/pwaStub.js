import { useSyncExternalStore } from "react"

let state = { offlineReady: false, needRefresh: false }
const listeners = new Set()
const calls = []

function emit() {
  listeners.forEach((listener) => listener())
}

export function setPwaState(patch) {
  state = { ...state, ...patch }
  emit()
}

export function resetPwaStub() {
  state = { offlineReady: false, needRefresh: false }
  calls.length = 0
  emit()
}

export function getPwaCalls() {
  return [...calls]
}

export function useRegisterSW() {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
    () => state
  )
  return {
    offlineReady: [snapshot.offlineReady, (value) => setPwaState({ offlineReady: Boolean(value) })],
    needRefresh: [snapshot.needRefresh, (value) => setPwaState({ needRefresh: Boolean(value) })],
    updateServiceWorker: (reload) => {
      calls.push(Boolean(reload))
      setPwaState({ needRefresh: false })
    },
  }
}
