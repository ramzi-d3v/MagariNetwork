export function getCarPricing(car) {
  const originalPrice = Number(String(car?.pricePerDay || car?.price || 0).replace(/[^0-9.]/g, ""))
  const discountPercent = Math.min(100, Math.max(0, Number(car?.discountPercent) || 0))
  const pricePerDay = originalPrice * (1 - discountPercent / 100)

  return {
    originalPrice,
    discountPercent,
    pricePerDay,
    hasDiscount: discountPercent > 0 && originalPrice > 0,
  }
}

export function getCarSlug(car) {
  const title = [car.brand || car.name, car.model].filter(Boolean).join(" ")
  const titleSlug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

  return `${car.id}--${titleSlug || "car"}`
}
