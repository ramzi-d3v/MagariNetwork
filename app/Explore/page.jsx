"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertCircle, CarFront, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react"
import Carcard from "@/components/Carcard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

const PAGE_SIZE = 18
const EMPTY_FILTERS = {
  search: "",
  category: "",
  transmissions: [],
  fuels: [],
  minPrice: "",
  maxPrice: "",
  sort: "featured",
}
const normalise = (value) => String(value || "").trim().toLowerCase()

function ToggleOption({ checked, label, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between py-1.5 text-xs text-[#4f544e] transition-colors hover:text-[#111310]">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-3.5 rounded border-input accent-[#111310]"
      />
    </label>
  )
}

function PriceRange({ bounds, filters, setFilters }) {
  const trackRef = useRef(null)
  const [dragging, setDragging] = useState(null)
  const min = filters.minPrice === "" ? bounds.min : Number(filters.minPrice)
  const max = filters.maxPrice === "" ? bounds.max : Number(filters.maxPrice)
  const span = Math.max(bounds.max - bounds.min, 1)
  const step = Math.max(1, Math.ceil(span / 100))
  const left = ((min - bounds.min) / span) * 100
  const right = 100 - ((max - bounds.min) / span) * 100

  const setMin = (value) => {
    const next = Math.min(Number(value), max)
    setFilters((current) => ({ ...current, minPrice: next === bounds.min ? "" : String(next) }))
  }
  const setMax = (value) => {
    const next = Math.max(Number(value), min)
    setFilters((current) => ({ ...current, maxPrice: next === bounds.max ? "" : String(next) }))
  }

  const updateFromPointer = (clientX, handle) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return
    const position = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const value = Math.round((bounds.min + position * span) / step) * step
    if (handle === "min") setMin(value)
    else setMax(value)
  }

  const startDrag = (event) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return
    const position = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    const clickedValue = bounds.min + position * span
    const handle = Math.abs(clickedValue - min) <= Math.abs(clickedValue - max) ? "min" : "max"
    setDragging(handle)
    event.currentTarget.setPointerCapture(event.pointerId)
    updateFromPointer(event.clientX, handle)
  }

  return (
    <fieldset className="border-b border-[#eceee9] pb-6">
      <legend className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        Daily rate
      </legend>
      <div className="mb-3 flex items-center justify-between text-xs font-medium text-[#111310]">
        <span>{formatTSh(min)}</span>
        <span>{formatTSh(max)}</span>
      </div>
      <div
        ref={trackRef}
        role="group"
        aria-label="Daily price range"
        onPointerDown={startDrag}
        onPointerMove={(event) => dragging && updateFromPointer(event.clientX, dragging)}
        onPointerUp={(event) => {
          setDragging(null)
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        className="relative mx-2 h-7 touch-none cursor-pointer"
      >
        <div className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[#e3e7de]" />
        <div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[#111310]"
          style={{ left: `${left}%`, right: `${right}%` }}
        />
        <span
          aria-hidden="true"
          className="absolute top-1/2 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#111310] bg-white shadow-xs"
          style={{ left: `${left}%` }}
        />
        <span
          aria-hidden="true"
          className="absolute top-1/2 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#111310] bg-white shadow-xs"
          style={{ left: `${100 - right}%` }}
        />
      </div>
    </fieldset>
  )
}

export default function ExplorePage() {
  const { cars, loading, error } = usePublishedCars()
  const [page, setPage] = useState(0)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setFilters({
      search: params.get("search") || params.get("brand") || "",
      category: params.get("category") || params.get("categoryId") || "",
      transmissions: params.getAll("transmission").map(normalise).filter(Boolean),
      fuels: params.getAll("fuel").map(normalise).filter(Boolean),
      minPrice: params.get("minPrice") || "",
      maxPrice: params.get("maxPrice") || "",
      sort: params.get("sort") || "featured",
    })
  }, [])

  useEffect(() => {
    setPage(0)
    const params = new URLSearchParams()
    if (filters.search) params.set("search", filters.search)
    if (filters.category) params.set("category", filters.category)
    filters.transmissions.forEach((value) => params.append("transmission", value))
    filters.fuels.forEach((value) => params.append("fuel", value))
    if (filters.minPrice) params.set("minPrice", filters.minPrice)
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice)
    if (filters.sort && filters.sort !== "featured") params.set("sort", filters.sort)
    window.history.replaceState(null, "", params.size ? `/Explore?${params}` : "/Explore")
  }, [filters])

  const categories = useMemo(() => {
    const names = new Set()
    for (const car of cars) {
      if (car.categoryName) names.add(car.categoryName)
    }
    return Array.from(names)
  }, [cars])

  const priceBounds = useMemo(() => {
    const prices = cars.map((car) => getCarPricing(car).pricePerDay).filter((price) => Number.isFinite(price))
    return { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 1000 }
  }, [cars])

  const filteredCars = useMemo(() => {
    const matching = cars.filter((car) => {
      const haystack = [car.brand, car.name, car.model, car.categoryName, car.transmission, car.fuel]
        .filter(Boolean)
        .join(" ")
      const price = getCarPricing(car).pricePerDay
      return (
        (!filters.search || normalise(haystack).includes(normalise(filters.search))) &&
        (!filters.category ||
          normalise(car.categoryName) === normalise(filters.category) ||
          car.categoryId === filters.category) &&
        (!filters.transmissions.length || filters.transmissions.includes(normalise(car.transmission))) &&
        (!filters.fuels.length || filters.fuels.includes(normalise(car.fuel))) &&
        (!filters.minPrice || price >= Number(filters.minPrice)) &&
        (!filters.maxPrice || price <= Number(filters.maxPrice))
      )
    })

    if (filters.sort === "price_asc") {
      return [...matching].sort((a, b) => getCarPricing(a).pricePerDay - getCarPricing(b).pricePerDay)
    }
    if (filters.sort === "price_desc") {
      return [...matching].sort((a, b) => getCarPricing(b).pricePerDay - getCarPricing(a).pricePerDay)
    }
    return matching
  }, [cars, filters])

  const hasFilters = Boolean(
    filters.search ||
      filters.category ||
      filters.transmissions.length ||
      filters.fuels.length ||
      filters.minPrice ||
      filters.maxPrice,
  )
  const pageCount = Math.ceil(filteredCars.length / PAGE_SIZE)
  const pageCars = filteredCars.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  useEffect(() => setPage((current) => Math.min(current, Math.max(0, pageCount - 1))), [pageCount])

  const updateList = (key, value) =>
    setFilters((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }))

  const filterPanel = (
    <div className="space-y-6">
      <div className="border-b border-[#eceee9] pb-6">
        <label
          htmlFor="fleet-search"
          className="mb-2.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
        >
          Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="fleet-search"
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
            placeholder="Make, model, or type"
            className="h-9 border-[#e3e7de] bg-white pl-8.5 text-xs shadow-none focus-visible:border-[#111310]"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setFilters((current) => ({ ...current, search: "" }))}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <PriceRange bounds={priceBounds} filters={filters} setFilters={setFilters} />

      <fieldset className="border-b border-[#eceee9] pb-6">
        <legend className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Transmission
        </legend>
        <div className="space-y-0.5">
          {[
            ["manual", "Manual"],
            ["automatic", "Automatic"],
          ].map(([value, label]) => (
            <ToggleOption
              key={value}
              label={label}
              checked={filters.transmissions.includes(value)}
              onChange={() => updateList("transmissions", value)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Fuel type
        </legend>
        <div className="space-y-0.5">
          {[
            ["electric", "Electric"],
            ["hybrid", "Hybrid"],
            ["petrol", "Petrol"],
            ["diesel", "Diesel"],
          ].map(([value, label]) => (
            <ToggleOption
              key={value}
              label={label}
              checked={filters.fuels.includes(value)}
              onChange={() => updateList("fuels", value)}
            />
          ))}
        </div>
      </fieldset>
    </div>
  )

  return (
    <div className="min-h-screen bg-white text-[#111310]">
      {/* Minimalistic editorial header */}
      <section aria-labelledby="explore-heading" className="relative overflow-hidden border-b border-[#eceee9] bg-[#fafbf9]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 h-full w-56 opacity-20 sm:w-80 sm:opacity-30 lg:w-[420px]"
          style={{
            WebkitMaskImage: "linear-gradient(to right, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.45) 62%, transparent 100%)",
            maskImage: "linear-gradient(to right, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.45) 62%, transparent 100%)",
          }}
        >
          <img
            src="/images/explore-car-sketch-left.jpg"
            alt=""
            className="size-full object-contain object-left-top mix-blend-multiply"
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-25 sm:w-96 sm:opacity-35 lg:w-[460px]"
          style={{
            WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.45) 62%, transparent 100%)",
            maskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.45) 62%, transparent 100%)",
          }}
        >
          <img
            src="/images/explore-car-sketch.jpg"
            alt=""
            className="size-full object-contain object-right-top mix-blend-multiply"
          />
        </div>
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-8 sm:pb-10 sm:pt-14">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#55713e]">
                Magari Collection
              </p>
              <h1 id="explore-heading" className="text-3xl font-semibold tracking-tight text-[#111310] sm:text-4xl lg:text-5xl">
                {filters.category ? filters.category : "Explore the fleet"}
              </h1>
              <p className="max-w-lg text-sm text-[#6b7068] sm:text-base">
                Curated, verified vehicles ready for city drives, executive travel, and weekend escapes.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setFiltersOpen((open) => !open)}
              className="gap-2 self-start rounded-full border-[#dce2d6] bg-white text-xs lg:hidden"
            >
              <SlidersHorizontal className="size-3.5" />
              Filters{hasFilters ? " (active)" : ""}
            </Button>
          </div>

          {categories.length > 0 && (
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilters((current) => ({ ...current, category: "" }))}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  !filters.category
                    ? "bg-[#111310] text-white"
                    : "border border-[#e3e7de] bg-white text-[#4f544e] hover:border-[#111310] hover:text-[#111310]"
                }`}
              >
                All vehicles
              </button>
              {categories.map((categoryName) => {
                const active = normalise(filters.category) === normalise(categoryName)
                return (
                  <button
                    key={categoryName}
                    type="button"
                    onClick={() => setFilters((current) => ({ ...current, category: active ? "" : categoryName }))}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#71855d] text-white"
                        : "border border-[#e3e7de] bg-white text-[#4f544e] hover:border-[#71855d] hover:text-[#111310]"
                    }`}
                  >
                    {categoryName}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 py-10 sm:px-8 lg:py-12">
        <div className="grid items-start gap-10 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
          <aside className="sticky top-24 hidden max-h-[calc(100vh-7rem)] self-start overflow-y-auto px-1 py-1 pr-4 lg:block">
            {filterPanel}
          </aside>

          {filtersOpen && (
            <div className="rounded-2xl border border-[#eceee9] bg-[#fafbf9] p-5 lg:hidden">
              {filterPanel}
            </div>
          )}

          <section className="min-w-0">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#eceee9] pb-4">
              <p className="text-xs font-medium text-muted-foreground">
                {loading
                  ? "Loading vehicles…"
                  : `${filteredCars.length} ${filteredCars.length === 1 ? "vehicle" : "vehicles"} available`}
              </p>

              <div className="flex items-center gap-3">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-[#111310]"
                  >
                    <RotateCcw className="size-3" /> Reset
                  </button>
                )}
                <Select
                  value={filters.sort}
                  onValueChange={(sort) => setFilters((current) => ({ ...current, sort }))}
                >
                  <SelectTrigger className="h-8 w-44 rounded-full border-[#e3e7de] bg-white text-xs shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="featured">Sort: Recommended</SelectItem>
                    <SelectItem value="price_asc">Price: Low to high</SelectItem>
                    <SelectItem value="price_desc">Price: High to low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {error ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#eceee9] py-16 text-sm text-muted-foreground">
                <AlertCircle className="size-4" />
                {error}
              </div>
            ) : loading ? (
              <div className="flex justify-center py-20">
                <div className="size-8 animate-spin rounded-full border-b-2 border-[#111310]" />
              </div>
            ) : filteredCars.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#dce2d6] py-20 text-center">
                <CarFront className="size-9 text-muted-foreground" />
                <p className="text-sm font-medium">
                  {hasFilters ? "No vehicles match these filters" : "No vehicles available"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {hasFilters ? "Try adjusting your search or filter selections." : "Published vehicles will appear here."}
                </p>
                {hasFilters && (
                  <Button variant="outline" size="sm" className="mt-2 rounded-full" onClick={() => setFilters(EMPTY_FILTERS)}>
                    Clear all filters
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 justify-items-center gap-7 sm:grid-cols-2 lg:grid-cols-3">
                  {pageCars.map((car) => (
                    <Carcard key={car.id} car={car} className="lg:max-w-md" />
                  ))}
                </div>

                {pageCount > 1 && (
                  <Pagination className="mt-14">
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          onClick={() => setPage((current) => Math.max(0, current - 1))}
                          className={page === 0 ? "pointer-events-none opacity-40" : "cursor-pointer"}
                        />
                      </PaginationItem>
                      {Array.from({ length: pageCount }, (_, index) => (
                        <PaginationItem key={index}>
                          <PaginationLink isActive={index === page} onClick={() => setPage(index)}>
                            {index + 1}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      <PaginationItem>
                        <PaginationNext
                          onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
                          className={page === pageCount - 1 ? "pointer-events-none opacity-40" : "cursor-pointer"}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
