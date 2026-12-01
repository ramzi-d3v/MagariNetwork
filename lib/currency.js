const tanzanianShillingFormatter = new Intl.NumberFormat("en-TZ", {
  maximumFractionDigits: 0,
})

export function formatTSh(value) {
  const amount = Number(value)
  return `TSh ${tanzanianShillingFormatter.format(Number.isFinite(amount) ? amount : 0)}`
}
