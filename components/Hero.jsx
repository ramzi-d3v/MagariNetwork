"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ChevronDown, Search } from "lucide-react"
import heroImage from "@/assets/hero.png"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

function buildDynamicBudgetOptions(cars) {
  const prices = cars
    .map((car) => getCarPricing(car).pricePerDay)
    .filter((price) => Number.isFinite(price) && price > 0)
    .sort((a, b) => a - b)

  if (!prices.length) {
    return [{ label: "Any daily rate", value: "" }]
  }

  const min = prices[0]
  const max = prices[prices.length - 1]
  const step = max >= 50000 ? 10000 : 5000
  const roundUp = (value) => Math.ceil(value / step) * step

  const rawPoints = [
    roundUp(min + (max - min) * 0.25),
    roundUp(min + (max - min) * 0.55),
    roundUp(max),
  ]
  const uniquePoints = [...new Set(rawPoints)].filter((point) => point > 0).sort((a, b) => a - b)

  return [
    { label: "Any daily rate", value: "" },
    ...uniquePoints.map((amount) => ({
      label: `Up to ${formatTSh(amount)} / day`,
      value: String(amount),
    })),
  ]
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="relative min-w-0 flex-1 cursor-pointer rounded-lg px-3 py-2 transition-colors hover:bg-neutral-50">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">{label}</span>
      <span className="relative mt-0.5 block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full cursor-pointer appearance-none truncate bg-transparent pr-5 text-xs font-semibold text-neutral-900 outline-none sm:text-sm"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-0 top-1/2 size-3.5 -translate-y-1/2 text-neutral-400" />
      </span>
    </label>
  )
}

export default function Hero() {
  const router = useRouter()
  const { cars, error } = usePublishedCars()
  const categories = useMemo(() => [...new Map(
    cars.filter((car) => car.categoryName)
      .map((car) => [car.categoryName.toLowerCase(), { id: car.categoryId || car.categoryName, name: car.categoryName }])
  ).values()].sort((a, b) => a.name.localeCompare(b.name)), [cars])

  const transmissionOptions = useMemo(() => {
    const distinct = [...new Set(
      cars.map((car) => String(car.transmission || "").trim().toLowerCase()).filter(Boolean)
    )]
    const values = distinct.length ? distinct : ["automatic", "manual"]
    return [
      { label: "All transmissions", value: "" },
      ...values.sort().map((value) => ({
        label: value.charAt(0).toUpperCase() + value.slice(1),
        value,
      })),
    ]
  }, [cars])

  const budgetOptions = useMemo(() => buildDynamicBudgetOptions(cars), [cars])

  const [categoryName, setCategoryName] = useState("")
  const [transmission, setTransmission] = useState("")
  const [maxPrice, setMaxPrice] = useState("")

  const searchFleet = (overrides = {}) => {
    const selectedCategory = overrides.category ?? categoryName
    const selectedTransmission = overrides.transmission ?? transmission
    const selectedPrice = overrides.maxPrice ?? maxPrice
    const params = new URLSearchParams()

    if (selectedCategory) params.set("category", selectedCategory)
    if (selectedTransmission) params.set("transmission", selectedTransmission)
    if (selectedPrice) params.set("maxPrice", selectedPrice)

    router.push(`/Explore${params.size ? `?${params.toString()}` : ""}`)
  }

  const categoryOptions = [
    { label: "All categories", value: "" },
    ...categories.map((category) => ({ label: category.name, value: category.name })),
  ]

  return (
    <section
      aria-label="Find a rental car"
      className="hero-responsive-bg relative isolate flex min-h-[680px] h-[calc(100svh-5rem)] w-full items-end overflow-hidden bg-white sm:min-h-[720px]"
      style={{ backgroundImage: `url("${heroImage.src}")` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white/75 via-transparent to-white/10" aria-hidden="true" />
      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] justify-end px-4 pb-8 sm:px-8 sm:pb-10 lg:px-14 lg:pb-14">
        <div className="w-full max-w-[720px]" data-purpose="fleet-filter">
          <div className="mb-6 ml-auto max-w-lg text-right sm:mb-8">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.15, ease: "easeOut" }}
              className="font-display text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl lg:text-[2.75rem]"
            >
              Find the right car for every journey.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.35, ease: "easeOut" }}
              className="ml-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-700 sm:text-base"
            >
              Explore our available fleet and choose a ride that fits your plans, style, and daily budget.
            </motion.p>
          </div>
          <motion.form
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.55, ease: "easeOut" }}
            className="relative z-10 flex flex-col items-stretch justify-between gap-3 rounded-2xl bg-white p-3 shadow-[0_0_25px_rgba(0,0,0,0.12)] sm:flex-row sm:items-center sm:gap-2 sm:p-4"
            onSubmit={(event) => {
              event.preventDefault()
              searchFleet()
            }}
          >
            <FilterSelect
              label="Car category"
              value={categoryName}
              options={categoryOptions}
              onChange={setCategoryName}
            />
            <div className="hidden h-8 w-px bg-neutral-200 sm:block" />
            <FilterSelect
              label="Transmission"
              value={transmission}
              options={transmissionOptions}
              onChange={setTransmission}
            />
            <div className="hidden h-8 w-px bg-neutral-200 sm:block" />
            <FilterSelect
              label="Daily budget"
              value={maxPrice}
              options={budgetOptions}
              onChange={setMaxPrice}
            />
            <button
              type="submit"
              aria-label="Search cars"
              className="flex h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#7A9B5F] px-6 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#6b8953] sm:w-[118px] sm:rounded-none"
            >
              <Search className="size-4" />
              <span>Search</span>
            </button>
          </motion.form>

          {error ? (
            <p className="mt-3 text-right text-xs text-neutral-700">Category filters are temporarily unavailable.</p>
          ) : categories.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-neutral-600">
              <span className="font-semibold text-neutral-800">Popular:</span>
              {categories.slice(0, 4).map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    setCategoryName(category.name)
                    searchFleet({ category: category.name })
                  }}
                  className="transition-colors hover:text-neutral-950 hover:underline"
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
