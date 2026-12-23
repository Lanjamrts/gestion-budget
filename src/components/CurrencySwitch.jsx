import { BOOKS, activeBook, setBook } from "../lib/book.js"

export default function CurrencySwitch({ value = activeBook(), onChange }) {
  const pick = onChange || ((code) => {
    setBook(code)
    window.location.reload()
  })
  return (
    <div className="books" role="group" aria-label="Devise / Currency">
      {BOOKS.map(([code, sign]) => (
        <button key={code} type="button" aria-pressed={value === code} title={code}
          onClick={() => value !== code && pick(code)}>{sign}</button>
      ))}
    </div>
  )
}
