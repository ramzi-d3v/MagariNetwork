"use client"

import Link from "next/link"
import { ArrowRight, CarFront, Cog, Fuel, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getCarPricing, getCarSlug } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

function Carcard({ car, className = "" }) {
  const title = [car.brand || car.name, car.model].filter(Boolean).join(" ")
  const { originalPrice, pricePerDay, discountPercent, hasDiscount } = getCarPricing(car)
  const carHref = `/cars/${getCarSlug(car)}`

  return (
    <article className={`group flex w-full max-w-sm flex-col overflow-hidden bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${className}`}>
      <Link href={carHref} className="relative block h-56 overflow-hidden bg-muted" aria-label={`View ${title}`}>
        {car.image
          ? <img src={car.image} alt={title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" onLoad={(event) => { event.currentTarget.style.display = "" }} onError={(event) => { event.currentTarget.style.display = "none" }} />
          : <div className="flex h-full items-center justify-center text-muted-foreground"><CarFront className="size-12" /></div>}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {car.categoryName && <Badge variant="secondary" className="bg-white/90 text-gray-900 backdrop-blur">{car.categoryName}</Badge>}
          <div className="flex items-center gap-2">
            {hasDiscount && <Badge className="border-0 bg-black text-white hover:bg-black">{discountPercent}% OFF</Badge>}
            {car.seats && (
              <Badge className="gap-1.5 border-0 bg-[#7A9B5F] text-white hover:bg-[#7A9B5F]">
                <Users className="size-3.5" />{car.seats} seats
              </Badge>
            )}
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {[car.year, car.transmission, car.fuel].filter(Boolean).join(" · ") || car.categoryName}
            </p>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
          {car.transmission && <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Cog className="size-3.5" />{car.transmission}</span>}
          {car.fuel && <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Fuel className="size-3.5" />{car.fuel}</span>}
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="min-w-0">
            <p className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-base font-semibold sm:text-lg">{formatTSh(pricePerDay)}</span>
              <span className="text-[11px] text-muted-foreground">/ day</span>
            </p>
            {hasDiscount && <p className="text-[11px] text-muted-foreground line-through">{formatTSh(originalPrice)}</p>}
          </div>
          <Button asChild size="sm" className="h-8 shrink-0 gap-1.5 px-3 text-xs">
            <Link href={carHref}>View <ArrowRight className="size-3.5" /></Link>
          </Button>
        </div>
      </div>
    </article>
  )
}

export default Carcard
