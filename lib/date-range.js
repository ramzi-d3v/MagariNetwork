function toLocalDate(value) {
  if (!value) return null

  const date = typeof value.toDate === "function"
    ? value.toDate()
    : value instanceof Date
      ? value
      : new Date(value)

  if (Number.isNaN(date.getTime())) return null
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function isDateWithinRange(value, range) {
  if (!range?.from && !range?.to) return true

  const date = toLocalDate(value)
  if (!date) return false

  const from = range.from && toLocalDate(range.from)
  const to = range.to && toLocalDate(range.to)
  return (!from || date >= from) && (!to || date <= to)
}
