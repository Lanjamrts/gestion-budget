/** Currency-aware money input. `value`/`onChange` use integer minor units. */
import { forwardRef, useEffect, useState } from "react"
import { toMinor, fromMinor } from "../lib/money.js"
import { money as moneyFn } from "../lib/i18n.js"
import { useLocale } from "../store/I18nContext.jsx"
import { Input } from "./Input.jsx"

export const MoneyInput = forwardRef(function MoneyInput(
  { value, onChange, currency = "EUR", locale: localeProp, onBlur, ...rest },
  ref
) {
  const activeLocale = useLocale()
  const locale = localeProp || activeLocale
  const [raw, setRaw] = useState(() => (value ? String(fromMinor(value, currency)) : ""))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setRaw(value ? String(fromMinor(value, currency)) : "")
  }, [value, currency, focused])

  const handleChange = (event) => {
    setRaw(event.target.value)
    const minor = toMinor(event.target.value, currency)
    onChange(Number.isSafeInteger(minor) ? minor : NaN)
  }

  return (
    <Input
      ref={ref}
      type="text"
      inputMode="decimal"
      value={focused ? raw : raw ? moneyFn(value || 0, currency, locale) : ""}
      onChange={handleChange}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        setFocused(false)
        const minor = toMinor(raw, currency)
        if (Number.isSafeInteger(minor)) setRaw(String(fromMinor(minor, currency)))
        onBlur?.(event)
      }}
      {...rest}
    />
  )
})
