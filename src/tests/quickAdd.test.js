import { describe, expect, it } from "vitest"
import { learnCategoryMap, parseQuickAdd, INCOME_WORDS } from "../lib/quickAdd.js"

const categories = [
  { id: "housing", name: "Logement", type: "expense" },
  { id: "groceries", name: "Alimentation", type: "expense" },
  { id: "transport", name: "Transport", type: "expense" },
  { id: "health", name: "Santé", type: "expense" },
  { id: "leisure", name: "Loisirs", type: "expense" },
  { id: "shopping", name: "Achats", type: "expense" },
  { id: "bills", name: "Factures", type: "expense" },
  { id: "education", name: "Éducation", type: "expense" },
  { id: "subscriptions", name: "Abonnements", type: "expense" },
  { id: "other", name: "Autre", type: "expense" },
  { id: "salary", name: "Salaire", type: "income" },
  { id: "freelance", name: "Freelance", type: "income" },
  { id: "gifts", name: "Cadeaux", type: "income" },
  { id: "other-income", name: "Autres revenus", type: "income" },
]
const accounts = [
  { id: "acc-checking", name: "Compte courant" },
  { id: "acc-savings", name: "Livret A" },
]
const context = { categories, accounts, today: "2026-12-22" }

describe("parseQuickAdd — fundamentals", () => {
  it("returns null for empty input", () => {
    expect(parseQuickAdd("", context)).toBeNull()
  })
  it("returns null for whitespace only", () => {
    expect(parseQuickAdd("   \t ", context)).toBeNull()
  })
  it("returns null when no amount is present", () => {
    expect(parseQuickAdd("courses", context)).toBeNull()
  })
  it("returns null for a zero amount", () => {
    expect(parseQuickAdd("0,00", context)).toBeNull()
  })
  it("returns null for undefined input", () => {
    expect(parseQuickAdd(undefined, context)).toBeNull()
  })
  it("works without any context", () => {
    expect(parseQuickAdd("café 4,50")).toMatchObject({ amount: 450, type: "expense", note: "café" })
  })
})

describe("parseQuickAdd — categories and notes", () => {
  it("parses an amount, alias category and note", () => {
    expect(parseQuickAdd("café 4,50", context)).toMatchObject({
      amount: 450, type: "expense", categoryId: "leisure", accountId: "acc-checking", date: "2026-12-22", note: "café",
    })
  })
  it("parses English coffee and yesterday", () => {
    expect(parseQuickAdd("coffee 4.5 yesterday", context)).toMatchObject({
      amount: 450, categoryId: "leisure", date: "2026-12-21", note: "coffee",
    })
  })
  it("parses groceries and a French relative date", () => {
    expect(parseQuickAdd("courses 45,20 hier", context)).toMatchObject({
      amount: 4520, categoryId: "groceries", date: "2026-12-21", note: "courses",
    })
  })
  it("matches the housing alias for rent", () => {
    expect(parseQuickAdd("loyer 1020", context)).toMatchObject({ categoryId: "housing", note: "loyer" })
  })
  it("matches leisure aliases for cinema", () => {
    expect(parseQuickAdd("cinema 12", context)).toMatchObject({ amount: 1200, categoryId: "leisure" })
  })
  it("matches leisure aliases for restaurant", () => {
    expect(parseQuickAdd("restaurant 45", context)).toMatchObject({ amount: 4500, categoryId: "leisure" })
  })
  it("matches subscriptions aliases for Netflix", () => {
    expect(parseQuickAdd("netflix 13,99", context)).toMatchObject({ categoryId: "subscriptions", note: "netflix" })
  })
  it("matches bills aliases for EDF", () => {
    expect(parseQuickAdd("EDF 78", context)).toMatchObject({ amount: 7800, categoryId: "bills" })
  })
  it("matches health aliases for pharmacy", () => {
    expect(parseQuickAdd("pharmacie 9,90", context)).toMatchObject({ categoryId: "health" })
  })
  it("matches shopping aliases for Amazon", () => {
    expect(parseQuickAdd("amazon 25", context)).toMatchObject({ categoryId: "shopping" })
  })
  it("matches transport aliases for fuel", () => {
    expect(parseQuickAdd("essence 60", context)).toMatchObject({ categoryId: "transport" })
  })
  it("matches education aliases for a book", () => {
    expect(parseQuickAdd("livre 18", context)).toMatchObject({ categoryId: "education" })
  })
  it("matches English category names", () => {
    const english = [
      { id: "groceries", name: "Groceries", type: "expense" },
      { id: "leisure", name: "Eating out", type: "expense" },
    ]
    expect(parseQuickAdd("groceries 20", { ...context, categories: english }).categoryId).toBe("groceries")
  })
  it("falls back to other for an unknown note", () => {
    expect(parseQuickAdd("truc 12", context)).toMatchObject({ categoryId: "other", note: "truc" })
  })
  it("strips surrounding punctuation from the note", () => {
    expect(parseQuickAdd("(café) 4,50", context).note).toBe("café")
  })
  it("keeps multi-word notes", () => {
    expect(parseQuickAdd("café du matin 4,50", context).note).toBe("café du matin")
  })
})

describe("parseQuickAdd — amounts", () => {
  it("accepts a comma decimal", () => {
    expect(parseQuickAdd("4,50", context).amount).toBe(450)
  })
  it("accepts a dot decimal", () => {
    expect(parseQuickAdd("4.50", context).amount).toBe(450)
  })
  it("accepts euro prefix with a space", () => {
    expect(parseQuickAdd("€ 4,50 café", context)).toMatchObject({ amount: 450, note: "café" })
  })
  it("accepts euro suffix with a space", () => {
    expect(parseQuickAdd("4,50 € café", context)).toMatchObject({ amount: 450, note: "café" })
  })
  it("accepts an attached euro suffix", () => {
    expect(parseQuickAdd("café 4,50€", context).amount).toBe(450)
  })
  it("accepts a dollar prefix", () => {
    expect(parseQuickAdd("$12 lunch", context).amount).toBe(1200)
  })
  it("accepts thousands separated by spaces", () => {
    expect(parseQuickAdd("loyer 1 200,50", context)).toMatchObject({ amount: 120050, categoryId: "housing", note: "loyer" })
  })
  it("accepts thousands with an integer amount", () => {
    expect(parseQuickAdd("salaire 3 050", context)).toMatchObject({ amount: 305000, type: "income" })
  })
  it("accepts narrow no-break thousands separators", () => {
    expect(parseQuickAdd("loyer 1\u202F200,50", context).amount).toBe(120050)
  })
  it("accepts non-breaking thousands separators", () => {
    expect(parseQuickAdd("loyer 1\u00A0200,50", context).amount).toBe(120050)
  })
  it("accepts US grouping and decimal", () => {
    expect(parseQuickAdd("laptop 1,200.50", context).amount).toBe(120050)
  })
  it("prefers a decimal amount over a leading quantity", () => {
    expect(parseQuickAdd("2 cafés 9,00", context)).toMatchObject({ amount: 900, categoryId: "leisure" })
  })
  it("prefers the later amount on an exact tie", () => {
    expect(parseQuickAdd("2026-12-22 10,00 20,00", context).amount).toBe(2000)
  })
  it("accepts a negative sign as expense", () => {
    expect(parseQuickAdd("-12,50", context).type).toBe("expense")
  })
  it("rejects a three-decimal amount", () => {
    expect(parseQuickAdd("1,234", context)).toBeNull()
  })
})

describe("parseQuickAdd — dates", () => {
  it("uses today by default", () => {
    expect(parseQuickAdd("café 4,50", context).date).toBe("2026-12-22")
  })
  it("resolves hier", () => {
    expect(parseQuickAdd("café 4,50 hier", context).date).toBe("2026-12-21")
  })
  it("resolves today", () => {
    expect(parseQuickAdd("café 4,50 today", context).date).toBe("2026-12-22")
  })
  it("resolves avant-hier", () => {
    expect(parseQuickAdd("loyer 800 avant-hier", context).date).toBe("2026-12-20")
  })
  it("resolves day before yesterday", () => {
    expect(parseQuickAdd("loyer 800 day before yesterday", context).date).toBe("2026-12-20")
  })
  it("resolves the day before yesterday with a leading article", () => {
    expect(parseQuickAdd("the day before yesterday taxi 20", context)).toMatchObject({ date: "2026-12-20", amount: 2000 })
  })
  it("resolves avant hier as two words", () => {
    expect(parseQuickAdd("taxi 20 avant hier", context).date).toBe("2026-12-20")
  })
  it("resolves tomorrow", () => {
    expect(parseQuickAdd("café 4,50 demain", context).date).toBe("2026-12-23")
  })
  it("resolves a French weekday name", () => {
    expect(parseQuickAdd("lundi 12,00 transport", context).date).toBe("2026-12-21")
  })
  it("resolves an English weekday name", () => {
    expect(parseQuickAdd("monday 12 transport", context).date).toBe("2026-12-21")
  })
  it("resolves dd/mm without taking it as an amount", () => {
    expect(parseQuickAdd("12/11 taxi 18", context)).toMatchObject({ amount: 1800, date: "2026-11-12" })
  })
  it("resolves dd/mm/yyyy", () => {
    expect(parseQuickAdd("03/02/2027 9,99", context).date).toBe("2027-02-03")
  })
  it("resolves an ISO date", () => {
    expect(parseQuickAdd("2026-11-03 9,99", context).date).toBe("2026-11-03")
  })
  it("resolves le 25 to the upcoming 25th", () => {
    expect(parseQuickAdd("salaire 2400 le 25", context)).toMatchObject({
      amount: 240000, type: "income", categoryId: "salary", date: "2026-12-25", note: "salaire",
    })
  })
  it("resolves a day already passed to next month", () => {
    expect(parseQuickAdd("le 5 loyer 800", context)).toMatchObject({ amount: 80000, date: "2027-01-05" })
  })
  it("resolves on the 25th", () => {
    expect(parseQuickAdd("on the 25 coffee 4", context).date).toBe("2026-12-25")
  })
  it("resolves on March 3 in the current year", () => {
    expect(parseQuickAdd("on March 3 coffee 4", context)).toMatchObject({ date: "2026-03-03", amount: 400 })
  })
  it("resolves day + French month name", () => {
    expect(parseQuickAdd("3 mars 12,50", context).date).toBe("2026-03-03")
  })
  it("resolves le 3 mars", () => {
    expect(parseQuickAdd("le 3 mars 12,50", context).date).toBe("2026-03-03")
  })
  it("ignores an impossible calendar date and keeps today", () => {
    expect(parseQuickAdd("32/13/2026 10", context).date).toBe("2026-12-22")
  })
  it("prefers the first simple date expression", () => {
    expect(parseQuickAdd("hier aujourd'hui café 4", context).date).toBe("2026-12-21")
  })
})

describe("parseQuickAdd — income and accounts", () => {
  it("detects income from a leading plus", () => {
    expect(parseQuickAdd("+3200 prime", context)).toMatchObject({
      amount: 320000, type: "income", categoryId: "other-income", note: "prime",
    })
  })
  it("detects income from salaire", () => {
    expect(parseQuickAdd("salaire 3050", context)).toMatchObject({ type: "income", categoryId: "salary", note: "salaire" })
  })
  it("detects income from gift", () => {
    expect(parseQuickAdd("+150 gift", context)).toMatchObject({ type: "income", categoryId: "gifts", note: "gift" })
  })
  it("detects income from cadeau", () => {
    expect(parseQuickAdd("cadeau 50", context)).toMatchObject({ type: "income", categoryId: "gifts", note: "cadeau" })
  })
  it("detects income from refund", () => {
    expect(parseQuickAdd("refund 20", context)).toMatchObject({ type: "income", categoryId: "other-income" })
  })
  it("keeps an explicit plus on a salary", () => {
    expect(parseQuickAdd("salaire +2400", context)).toMatchObject({ amount: 240000, type: "income", categoryId: "salary" })
  })
  it("lists gift among income words", () => {
    expect(INCOME_WORDS).toContain("gift")
    expect(INCOME_WORDS).toContain("cadeau")
  })
  it("matches the savings account by its type word", () => {
    expect(parseQuickAdd("50 épargne", context)).toMatchObject({ amount: 5000, accountId: "acc-savings" })
  })
  it("matches the savings account by name", () => {
    expect(parseQuickAdd("50 livret", context)).toMatchObject({ accountId: "acc-savings" })
  })
  it("matches the checking account by name", () => {
    expect(parseQuickAdd("50 courant", context)).toMatchObject({ accountId: "acc-checking" })
  })
  it("keeps the first account when no account word is present", () => {
    expect(parseQuickAdd("50", context).accountId).toBe("acc-checking")
  })
  it("returns an empty account when none are given", () => {
    expect(parseQuickAdd("50", { categories }).accountId).toBe("")
  })
})

describe("learnCategoryMap", () => {
  const history = [
    { type: "expense", categoryId: "groceries", note: "Monoprix" },
    { type: "expense", categoryId: "groceries", note: "Monoprix courses" },
    { type: "expense", categoryId: "leisure", note: "Café" },
    { type: "expense", categoryId: "leisure", note: "Café" },
    { type: "expense", categoryId: "transport", note: "Boulot" },
    { type: "expense", categoryId: "health", note: "Boulot" },
    { type: "transfer", categoryId: "groceries", note: "Virement" },
    { type: "expense", categoryId: "other", note: "les de" },
    { type: "expense", categoryId: "other", note: "" },
  ]

  it("learns repeated note words", () => {
    expect(learnCategoryMap(history)).toMatchObject({ monoprix: "groceries", cafe: "leisure" })
  })
  it("skips words with a tied category", () => {
    expect(learnCategoryMap(history).boulot).toBeUndefined()
  })
  it("ignores transfers, stop words and empty notes", () => {
    const learned = learnCategoryMap([...history, { type: "expense", categoryId: "other", note: "les de" }])
    expect(learned.virement).toBeUndefined()
    expect(learned.les).toBeUndefined()
    expect(learned.de).toBeUndefined()
  })
  it("respects a custom minCount", () => {
    expect(learnCategoryMap(history, { minCount: 1 }).boulot).toBeUndefined()
    expect(learnCategoryMap([{ type: "expense", categoryId: "leisure", note: "Cinema" }], { minCount: 1 }).cinema).toBe("leisure")
  })
  it("returns an empty map for no transactions", () => {
    expect(learnCategoryMap()).toEqual({})
  })
  it("uses learned words as a category fallback", () => {
    const parsed = parseQuickAdd("monoprix 22,40", { ...context, learned: learnCategoryMap(history) })
    expect(parsed).toMatchObject({ amount: 2240, categoryId: "groceries", note: "monoprix" })
  })
  it("lets the dictionary win over learned words", () => {
    const learned = { netflix: "leisure" }
    expect(parseQuickAdd("netflix 13,99", { ...context, learned }).categoryId).toBe("subscriptions")
  })
  it("ignores learned categories outside the current type", () => {
    const learned = { inconnu: "salary" }
    expect(parseQuickAdd("inconnu 10", { ...context, learned }).categoryId).toBe("other")
  })
})
