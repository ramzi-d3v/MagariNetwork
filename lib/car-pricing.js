export const MAX_CAR_IMAGES = 5
export const PARTNER_COMMISSION_PERCENT = 30

export function getPartnerCommissionBreakdown(car) {
  const { pricePerDay } = getCarPricing(car)
  const commissionAmount = pricePerDay * (PARTNER_COMMISSION_PERCENT / 100)
  const partnerNet = pricePerDay - commissionAmount
  return {
    commissionPercent: PARTNER_COMMISSION_PERCENT,
    effectiveRate: pricePerDay,
    commissionAmount,
    partnerNet,
  }
}

export function getCarImages(car) {
  return [...new Set(
    [car?.image, ...(Array.isArray(car?.images) ? car.images : [])]
      .filter((image) => typeof image === "string" && image.trim())
  )].slice(0, MAX_CAR_IMAGES)
}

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
