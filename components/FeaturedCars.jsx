"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, CarFront, Cog, Fuel, Users } from "lucide-react"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing, getCarSlug } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

const AUTOPLAY_MS = 5000
const AUTOPLAY_SECONDS = AUTOPLAY_MS / 1000
const FADE_MS = 450
const MAX_FEATURED_CARS = 5

export default function FeaturedCars() {
  const { cars, loading, error } = usePublishedCars()
  const [index, setIndex] = useState(0)
  const [fade, setFade] = useState(true)
  const [countdown, setCountdown] = useState(AUTOPLAY_SECONDS)
  const timerRef = useRef(null)
  const fadeTimeoutRef = useRef(null)
  const countdownRef = useRef(AUTOPLAY_SECONDS)

  const featuredCars = useMemo(() => {
    const seenCategories = new Set()
    const categoryFeaturedCars = cars.filter((car) => {
      const categoryKey = car.categoryId || car.categoryName || car.id
      if (seenCategories.has(categoryKey)) return false
      seenCategories.add(categoryKey)
      return true
    })
    const featuredIds = new Set(categoryFeaturedCars.map((car) => car.id))
    const remainingCars = cars.filter((car) => !featuredIds.has(car.id))
    return [...categoryFeaturedCars, ...remainingCars].slice(0, MAX_FEATURED_CARS)
  }, [cars])

  const changeSlide = (updater) => {
    countdownRef.current = AUTOPLAY_SECONDS
    setCountdown(AUTOPLAY_SECONDS)
    setFade(false)
    clearTimeout(fadeTimeoutRef.current)
    fadeTimeoutRef.current = setTimeout(() => {
      setIndex(updater)
      setFade(true)
    }, FADE_MS)
  }

  useEffect(() => {
    countdownRef.current = AUTOPLAY_SECONDS
    setCountdown(AUTOPLAY_SECONDS)
    if (featuredCars.length <= 1) return

    timerRef.current = setInterval(() => {
      countdownRef.current -= 1
      if (countdownRef.current <= 0) {
        changeSlide((current) => (current + 1) % featuredCars.length)
      } else {
        setCountdown(countdownRef.current)
      }
    }, 1000)

    return () => {
      clearInterval(timerRef.current)
      clearTimeout(fadeTimeoutRef.current)
    }
  }, [featuredCars.length])

  useEffect(() => {
    setIndex(0)
  }, [featuredCars.length])

  const car = featuredCars[index]
  const title = car
    ? [car.brand || car.name, car.model].filter(Boolean).join(" ")
    : ""
  const pricing = car ? getCarPricing(car) : null
  const carDetails = car
    ? [
        car.seats ? { label: `${car.seats} seats`, Icon: Users } : null,
        car.transmission ? { label: car.transmission, Icon: Cog } : null,
        car.fuel ? { label: car.fuel, Icon: Fuel } : null,
      ].filter(Boolean)
    : []

  return (
    <section aria-labelledby="featured-cars-heading" className="bg-[#f8faf7] px-6 py-12 md:px-10 md:py-16 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 md:mb-8">
          <h2 id="featured-cars-heading" className="max-w-3xl text-2xl font-bold leading-tight tracking-tight text-gray-900 sm:text-3xl lg:text-4xl">
            Find a car for your next plan.
          </h2>
        </div>

        {loading ? (
          <div className="min-h-[400px] animate-pulse rounded-[1.75rem] bg-neutral-200" />
        ) : (
          <div className="relative min-h-[400px] overflow-hidden rounded-[1.75rem] bg-[#111310]">
            <div
              className="absolute inset-0 transition-opacity"
              style={{ opacity: fade ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
            >
              {car?.image ? (
                <img src={car.image} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-white/20">
                  <CarFront size={100} strokeWidth={1} />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#0d0d0d]/95 via-[#0d0d0d]/75 to-[#0d0d0d]/30" />
            </div>

            {car && (
              <Link
                href={`/cars/${getCarSlug(car)}`}
                className="absolute right-5 top-5 z-20 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#111310] transition-colors hover:bg-[#e8eee1] sm:right-7 sm:top-7"
              >
                View this car <ArrowUpRight size={15} />
              </Link>
            )}

            {featuredCars.length > 1 && (
              <div className="absolute left-5 top-5 z-20 flex items-center gap-2.5 text-sm font-medium tracking-wider text-white sm:left-7 sm:top-7">
                <span className="relative inline-flex size-9 items-center justify-center" role="img" aria-label={`${countdown} seconds until next car`}>
                  <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      stroke="#b8d29e"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 15}
                      strokeDashoffset={2 * Math.PI * 15 * (1 - countdown / AUTOPLAY_SECONDS)}
                      style={{ transition: "stroke-dashoffset 1s linear" }}
                    />
                  </svg>
                  <span className="text-xs tabular-nums">{String(countdown).padStart(2, "0")}</span>
                </span>
              </div>
            )}

            <div
              className="relative z-10 flex min-h-[400px] items-center p-6 sm:p-9 md:p-10"
              aria-live="polite"
            >
              <div
                className="max-w-xl transition-opacity"
                style={{ opacity: fade ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
              >
                {car ? (
                  <>
                    <span className="mb-5 inline-block rounded-full bg-[#76945e]/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#b8d29e]">
                      {car.categoryName || "Featured car"}
                    </span>
                    <h3 className="mb-4 text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                      {title || "Your next ride"}
                    </h3>
                    {carDetails.length > 0 && (
                      <div className="mb-6 flex flex-wrap gap-x-5 gap-y-3 text-sm text-white/75">
                        {carDetails.map(({ label, Icon }) => (
                          <span key={label} className="flex items-center gap-2">
                            <Icon size={16} className="text-[#b8d29e]" /> {label}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
                      {pricing?.pricePerDay > 0 && (
                        <p className="text-white">
                          <span className="text-2xl font-semibold sm:text-3xl">{formatTSh(pricing.pricePerDay)}</span>
                          <span className="ml-1 text-sm text-white/65">/ day</span>
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="max-w-md text-white">
                    <CarFront className="mb-5 size-10 text-[#b8d29e]" />
                    <h3 className="mb-3 text-2xl font-semibold">Find a car for every occasion</h3>
                    <p className="text-sm leading-relaxed text-white/70">
                      {error || "New vehicles will appear here as soon as they are available."}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {featuredCars.length > 1 && (
              <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 sm:bottom-7 sm:right-7">
                {featuredCars.map((featured, itemIndex) => (
                  <button
                    key={featured.id}
                    type="button"
                    aria-label={`Show ${featured.categoryName || "featured car"} option ${itemIndex + 1}`}
                    aria-current={itemIndex === index ? "true" : undefined}
                    onClick={() => changeSlide(itemIndex)}
                    className={`h-[7px] rounded-full border-0 p-0 transition-all duration-300 ${
                      itemIndex === index ? "w-[22px] bg-[#87A96B]" : "w-[7px] bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
                <button
                  type="button"
                  aria-label="Next featured car"
                  onClick={() => changeSlide((current) => (current + 1) % featuredCars.length)}
                  className="ml-1 inline-flex size-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
