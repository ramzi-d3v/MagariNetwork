"use client"

import Link from "next/link"
import { ArrowUpRight, CalendarDays, CarFront, CircleDollarSign, Gauge, Users } from "lucide-react"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

function getFleetStats(cars) {
  const categories = new Set(cars.map((car) => car.categoryId).filter(Boolean))
  const brands = new Set(cars.map((car) => car.brand || car.name).filter(Boolean))
  const dailyRates = cars.map((car) => getCarPricing(car).pricePerDay).filter((price) => price > 0)
  const averageRate = dailyRates.length
    ? Math.round(dailyRates.reduce((total, price) => total + price, 0) / dailyRates.length)
    : null

  return [
    [String(cars.length), "cars in our fleet"],
    [String(categories.size), "car categories"],
    [String(brands.size), "vehicle brands"],
    [averageRate ? formatTSh(averageRate) : "—", "average daily rate"],
  ]
}

export function AboutSection() {
  const { cars } = usePublishedCars()
  const [featuredCar, ...otherCars] = cars
  const title = featuredCar
    ? [featuredCar.brand || featuredCar.name, featuredCar.model].filter(Boolean).join(" ")
    : "A fleet for every journey"

  return (
    <section aria-labelledby="about-heading" className="bg-white mt-20">
      <div className="grid gap-5 bg-white sm:grid-cols-[180px_1fr] sm:gap-8">
        <p className="pl-2 pt-2 text-xs leading-5 text-neutral-500 sm:text-sm">About Magari Network</p>
        <h1 id="about-heading" className="font-display m-0 text-3xl font-normal leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          Find a dependable ride for every plan, from everyday city trips to your next big adventure.
        </h1>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="flex min-h-[300px] flex-col rounded-[14px] bg-[#fafafa] px-5 pb-5 pt-5 lg:min-h-[340px]">
          <CarFront size={25} strokeWidth={1.7} />
          <p className="mb-0 mt-8 text-sm leading-relaxed text-neutral-700 sm:text-base">
            Browse current listings, compare daily rates, and choose a car that fits the way you travel.
          </p>
          <div className="mb-5 mt-5 flex items-center justify-between gap-2 text-xs leading-4 text-neutral-600 sm:text-sm">
            <span className="flex items-center gap-2"><CalendarDays size={17} /><span>Flexible<br />dates</span></span>
            <span className="flex items-center gap-2"><CircleDollarSign size={17} /><span>Clear daily<br />rates</span></span>
            <span className="flex items-center gap-2"><Gauge size={17} /><span>Compare<br />vehicles</span></span>
          </div>
          <div className="mt-auto flex items-center gap-2">
            <Link href="/Explore" className="rounded-full bg-[#111310] px-6 py-3 text-xs text-white transition-colors hover:bg-[#454b3d] sm:text-sm">
              Explore cars
            </Link>
            <Link href="/Explore" aria-label="Explore available cars" className="flex size-10 items-center justify-center rounded-full bg-[#111310] text-white transition-colors hover:bg-[#454b3d]">
              <ArrowUpRight size={17} strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        <div className="relative min-h-[300px] overflow-hidden rounded-[13px] bg-neutral-100 lg:min-h-[340px]">
          {featuredCar?.image ? (
            <img src={featuredCar.image} alt={title} className="absolute inset-0 size-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-neutral-400"><CarFront size={64} strokeWidth={1.2} /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/55" />
          <h2 className="font-display absolute left-5 top-5 text-xl font-medium text-white sm:text-2xl">{featuredCar ? "Featured car" : "Our fleet"}</h2>
          {featuredCar && (
            <p className="absolute bottom-5 left-5 right-5 text-lg font-medium text-white sm:text-xl">
              {title}
              {getCarPricing(featuredCar).pricePerDay > 0 && (
                <span className="mt-2 block text-sm font-normal text-white/85">
                  {formatTSh(getCarPricing(featuredCar).pricePerDay)} / day
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex min-h-[300px] flex-col overflow-hidden rounded-[14px] bg-[#fafafa] px-5 pb-5 lg:min-h-[340px]">
          <div className="relative mx-auto h-[205px] w-full max-w-[280px]" aria-label="More vehicles in our fleet">
            {otherCars.slice(0, 3).map((car, index) => (
              <div
                key={car.id}
                className="absolute top-10 h-[140px] w-[105px] overflow-hidden rounded-lg border-2 border-white bg-neutral-100 shadow-md"
                style={{
                  left: `${24 + index * 58}px`,
                  transform: `rotate(${(index - 1) * 13}deg)`,
                  zIndex: index + 1,
                }}
              >
                {car.image ? (
                  <img src={car.image} alt="" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center text-neutral-400"><CarFront size={24} /></div>
                )}
              </div>
            ))}
            {!otherCars.length && (
              <div className="absolute inset-0 flex items-center justify-center text-neutral-300">
              <Users size={58} strokeWidth={1.2} />
              </div>
            )}
          </div>
          <p className="mb-0 mt-auto text-sm leading-relaxed text-neutral-700 sm:text-base">
            See the latest vehicles published by our team and find your next ride.
          </p>
        </div>
      </div>

      <div className="mx-auto mt-10 grid w-full max-w-4xl grid-cols-2 gap-y-6 sm:grid-cols-4">
        {getFleetStats(cars).map(([value, label]) => (
          <div key={label} className="text-center">
            <p className="text-3xl leading-9 tracking-tight sm:text-4xl">{value}</p>
            <p className="mt-1 text-xs leading-5 text-neutral-600 sm:text-sm">{label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
