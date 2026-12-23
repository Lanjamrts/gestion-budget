/** Store the sample history, as a returning user would have it. */
import { createDefaultState, serializeState, STORAGE_KEY } from "../../lib/schema.js"
import { generateDemoData } from "./sampleData.js"

export function seedSample(settings = {}) {
  const base = createDefaultState()
  const sample = generateDemoData({ currency: "EUR", now: new Date() })
  const { accounts, transactions, budgets, goals, recurring } = sample
  localStorage.setItem(STORAGE_KEY, serializeState({
    ...base, accounts, transactions, budgets, goals, recurring,
    settings: { ...base.settings, onboardingDone: true, ...settings },
  }))
}
