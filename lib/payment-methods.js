export const PAYMENT_PROVIDERS = [
  {
    id: "mpesa",
    label: "Vodacom M-Pesa",
    logo: "/payment-logos/mpesa.png",
  },
  {
    id: "airtel",
    label: "Airtel Money",
    logo: "/payment-logos/airtel.png",
  },
  {
    id: "halopesa",
    label: "HaloPesa",
    logo: "/payment-logos/halopesa.png",
  },
]

const PROVIDER_BY_ID = Object.fromEntries(
  PAYMENT_PROVIDERS.map((provider) => [provider.id, provider]),
)

/**
 * Resolves the provider metadata (id, label, logo) for a saved payment method.
 * Falls back to matching the method name for legacy records without a provider field.
 */
export function getPaymentProvider(method) {
  if (!method) return null
  if (typeof method === "string") {
    const normalized = method.toLowerCase()
    if (normalized.includes("vodacom") || normalized.includes("m-pesa") || normalized.includes("mpesa")) {
      return PROVIDER_BY_ID.mpesa
    }
    if (normalized.includes("airtel")) return PROVIDER_BY_ID.airtel
    if (normalized.includes("halo")) return PROVIDER_BY_ID.halopesa
    return null
  }
  if (method.provider && PROVIDER_BY_ID[method.provider]) {
    return PROVIDER_BY_ID[method.provider]
  }
  if (method.logo) {
    return {
      id: method.provider || "custom",
      label: method.providerLabel || method.name || "",
      logo: method.logo,
    }
  }
  return getPaymentProvider(method.name)
}
