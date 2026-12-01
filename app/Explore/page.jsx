"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertCircle, CarFront, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react"
import Carcard from "@/components/Carcard"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Pagination, PaginationContent, PaginationItem, PaginationPrevious, PaginationNext, PaginationLink } from "@/components/ui/pagination"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

const PAGE_SIZE = 18
const EMPTY_FILTERS = { search: "", transmissions: [], fuels: [], minPrice: "", maxPrice: "" }
const normalise = (value) => String(value || "").trim().toLowerCase()

function ToggleOption({ checked, label, onChange }) {
  return <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm"><input type="checkbox" checked={checked} onChange={onChange} className="size-4 rounded border-input accent-[#7A9B5F]" /><span>{label}</span></label>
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
  const format = formatTSh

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

  return <fieldset className="border-b pb-5">
    <legend className="mb-3 text-sm font-medium">Daily price</legend>
    <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground"><span>{format(min)}</span><span>{format(max)}</span></div>
    <div ref={trackRef} role="group" aria-label="Daily price range" onPointerDown={startDrag} onPointerMove={(event) => dragging && updateFromPointer(event.clientX, dragging)} onPointerUp={(event) => { setDragging(null); event.currentTarget.releasePointerCapture(event.pointerId) }} className="relative h-8 touch-none cursor-pointer">
      <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
      <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#7A9B5F]" style={{ left: `${left}%`, right: `${right}%` }} />
      <span aria-hidden="true" className="absolute top-1/2 z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7A9B5F] bg-white shadow-sm" style={{ left: `${left}%` }} />
      <span aria-hidden="true" className="absolute top-1/2 z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7A9B5F] bg-white shadow-sm" style={{ left: `${100 - right}%` }} />
    </div>
  </fieldset>
}

export default function ExplorePage() {
  const { cars, loading, error } = usePublishedCars()
  const [page, setPage] = useState(0)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setFilters({ search: params.get("search") || params.get("brand") || "", transmissions: params.getAll("transmission"), fuels: params.getAll("fuel"), minPrice: params.get("minPrice") || "", maxPrice: params.get("maxPrice") || "" })
  }, [])

  useEffect(() => {
    setPage(0)
    const params = new URLSearchParams()
    if (filters.search) params.set("search", filters.search)
    filters.transmissions.forEach((value) => params.append("transmission", value))
    filters.fuels.forEach((value) => params.append("fuel", value))
    if (filters.minPrice) params.set("minPrice", filters.minPrice)
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice)
    window.history.replaceState(null, "", params.size ? `/Explore?${params}` : "/Explore")
  }, [filters])

  const priceBounds = useMemo(() => {
    const prices = cars.map((car) => getCarPricing(car).pricePerDay).filter((price) => Number.isFinite(price))
    return { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 1000 }
  }, [cars])
  const filteredCars = useMemo(() => cars.filter((car) => {
    const haystack = [car.brand, car.name, car.model, car.categoryName, car.transmission, car.fuel].filter(Boolean).join(" ")
    const price = getCarPricing(car).pricePerDay
    return (!filters.search || normalise(haystack).includes(normalise(filters.search))) && (!filters.transmissions.length || filters.transmissions.includes(normalise(car.transmission))) && (!filters.fuels.length || filters.fuels.includes(normalise(car.fuel))) && (!filters.minPrice || price >= Number(filters.minPrice)) && (!filters.maxPrice || price <= Number(filters.maxPrice))
  }), [cars, filters])
  const hasFilters = Boolean(filters.search || filters.transmissions.length || filters.fuels.length || filters.minPrice || filters.maxPrice)
  const pageCount = Math.ceil(filteredCars.length / PAGE_SIZE)
  const pageCars = filteredCars.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  useEffect(() => setPage((current) => Math.min(current, Math.max(0, pageCount - 1))), [pageCount])
  const updateList = (key, value) => setFilters((current) => ({ ...current, [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value] }))

  const filterPanel = <div className="space-y-6">
    <div className="border-b pb-5"><label htmlFor="fleet-search" className="mb-2 block text-sm font-medium">Search</label><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input id="fleet-search" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Make, model, or type" className="h-10 pl-9" />{filters.search && <button type="button" onClick={() => setFilters((current) => ({ ...current, search: "" }))} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>}</div></div>
    <PriceRange bounds={priceBounds} filters={filters} setFilters={setFilters} />
    <fieldset className="border-b pb-5"><legend className="mb-2 text-sm font-medium">Transmission</legend><div className="space-y-1">{[["manual", "Manual"], ["automatic", "Automatic"]].map(([value, label]) => <ToggleOption key={value} label={label} checked={filters.transmissions.includes(value)} onChange={() => updateList("transmissions", value)} />)}</div></fieldset>
    <fieldset><legend className="mb-2 text-sm font-medium">Fuel type</legend><div className="space-y-1">{[["electric", "Electric"], ["hybrid", "Hybrid"], ["petrol", "Petrol"], ["diesel", "Diesel"]].map(([value, label]) => <ToggleOption key={value} label={label} checked={filters.fuels.includes(value)} onChange={() => updateList("fuels", value)} />)}</div></fieldset>
  </div>

  return <>
    <section aria-labelledby="explore-heading" className="relative h-[160px] w-full overflow-hidden bg-neutral-900 sm:h-[180px] lg:h-[210px]">
      <img src="https://www.auto-in-china.com/candidate-media/2024/11/BMW-M5-1.jpg" alt="" className="absolute inset-0 size-full object-cover object-center" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/35" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 pb-6 sm:flex-row sm:items-end sm:px-8 sm:pb-8">
          <div className="text-white">
            <p className="text-sm font-medium text-white/80">DriveEase fleet</p>
            <h1 id="explore-heading" className="mt-1 text-3xl font-semibold md:text-4xl">Available cars</h1>
            <p className="mt-2 text-sm text-white/85 sm:text-base">Find the right car for your next trip.</p>
          </div>
          <Button variant="outline" onClick={() => setFiltersOpen((open) => !open)} className="gap-2 border-white/60 bg-white/90 text-neutral-900 hover:bg-white lg:hidden">
            <SlidersHorizontal className="size-4" /> Filters{hasFilters && " active"}
          </Button>
        </div>
      </div>
    </section>
  <main className="mx-auto min-h-[70vh] max-w-7xl px-4 py-10 md:px-8">
    <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-20 hidden max-h-[calc(100vh-5rem)] self-start overflow-y-auto border-r border-neutral-200 bg-transparent py-5 pr-5 lg:block">
        {filterPanel}
      </aside>
      {filtersOpen && <div className="rounded-xl border bg-card p-5 shadow-sm lg:hidden">{filterPanel}</div>}
      <section className={filtersOpen ? "lg:col-start-2" : ""}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{loading ? "Loading cars…" : `${filteredCars.length} ${filteredCars.length === 1 ? "car" : "cars"} available`}</p>
          {hasFilters && <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)} className="gap-1.5 text-muted-foreground"><RotateCcw className="size-3.5" /> Clear filters</Button>}
        </div>
      {error ? <Card><CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><AlertCircle className="size-4" />{error}</CardContent></Card> : loading ? <div className="flex justify-center py-16"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div> : filteredCars.length === 0 ? <Card><CardContent className="flex flex-col items-center gap-3 py-16 text-center"><CarFront className="size-9 text-muted-foreground" /><p className="font-medium">{hasFilters ? "No cars match these filters" : "No cars available"}</p><p className="text-sm text-muted-foreground">{hasFilters ? "Try adjusting your search or filters." : "Published cars will appear here."}</p>{hasFilters && <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>Clear all filters</Button>}</CardContent></Card> : <><div className="grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-2 lg:grid-cols-3">{pageCars.map((car) => <Carcard key={car.id} car={car} className="lg:max-w-md" />)}</div><Pagination className="mt-12"><PaginationContent><PaginationItem><PaginationPrevious onClick={() => setPage((current) => Math.max(0, current - 1))} className={page === 0 ? "pointer-events-none opacity-50" : "cursor-pointer"} /></PaginationItem>{Array.from({ length: Math.max(pageCount, 1) }, (_, index) => <PaginationItem key={index}><PaginationLink isActive={index === page} onClick={() => setPage(index)}>{index + 1}</PaginationLink></PaginationItem>)}<PaginationItem><PaginationNext onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))} className={page === pageCount - 1 ? "pointer-events-none opacity-50" : "cursor-pointer"} /></PaginationItem></PaginationContent></Pagination></>}</section></div>
  </main>
  </>
}
