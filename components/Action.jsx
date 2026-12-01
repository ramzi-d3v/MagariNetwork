"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, CarFront } from "lucide-react"
import { Button } from "./ui/button"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

export default function Action() {
  const router = useRouter()
  const { cars } = usePublishedCars()
  const featuredCars = cars.slice(0, 6)
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setCurrent((index) => Math.min(index, Math.max(0, featuredCars.length - 1)))
  }, [featuredCars.length])

  useEffect(() => {
    if (paused || featuredCars.length < 2) return
    const timer = setInterval(() => setCurrent((index) => (index + 1) % featuredCars.length), 4000)
    return () => clearInterval(timer)
  }, [featuredCars.length, paused])

  const car = featuredCars[current]
  if (!car) return null

  const title = [car.brand || car.name, car.model].filter(Boolean).join(" ")
  const { originalPrice, pricePerDay, discountPercent, hasDiscount } = getCarPricing(car)

  return (
    <section className="relative mx-auto flex min-h-[420px] max-w-7xl flex-col-reverse items-center gap-8 overflow-hidden bg-white px-4 py-8 md:flex-row md:px-8">
      <div className="z-10 w-full md:w-1/2 md:px-8">
        <h2 className="mb-4 text-3xl font-semibold md:text-4xl">{title}</h2>
        {car.description && <p className="mb-3 text-gray-700">{car.description}</p>}
        <p className="mb-6 text-sm font-medium text-muted-foreground">
          {car.year ? `${car.year} · ` : ""}{car.transmission || "Automatic"} · {car.fuel || "Petrol"} · {formatTSh(pricePerDay)} / day
          {hasDiscount && <span className="ml-2 text-xs line-through">{formatTSh(originalPrice)}</span>}
        </p>
        {hasDiscount && <p className="mb-4 text-sm font-medium text-rose-600">Save {discountPercent}%</p>}
        <div className="flex items-center gap-3">
          <Button onClick={() => router.push(`/book/${car.id}`)}>Rent this car</Button>
          <Button variant="outline" onClick={() => router.push("/Explore")}>
            View fleet <ArrowRight className="ml-2 size-4" />
          </Button>
        </div>
        {featuredCars.length > 1 && (
          <div className="mt-6 flex gap-2" aria-label="Featured car slides">
            {featuredCars.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show ${item.brand} ${item.model || ""}`}
                aria-current={index === current}
                onClick={() => setCurrent(index)}
                className={`h-2.5 rounded-full transition-all ${index === current ? "w-8 bg-primary" : "w-2.5 bg-gray-300"}`}
              />
            ))}
          </div>
        )}
      </div>
      <div
        className="relative h-64 w-full overflow-hidden rounded-3xl bg-gray-100 md:h-[360px] md:w-1/2"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {car.image ? (
          <img
            key={car.id}
            src={car.image}
            alt={title}
            className="h-full w-full object-cover transition-opacity duration-500"
            onLoad={(event) => { event.currentTarget.style.display = "" }}
            onError={(event) => { event.currentTarget.style.display = "none" }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground"><CarFront className="size-12" /></div>
        )}
      </div>
    </section>
  )
}
