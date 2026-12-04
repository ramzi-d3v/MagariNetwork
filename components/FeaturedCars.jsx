"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, CarFront } from "lucide-react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { db } from "@/firebase/firebaseInit"
import { usePublishedCars } from "@/lib/usePublishedCars"
import { getCarPricing, getCarSlug } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"

const CATEGORY_COPY = [
  {
    match: /luxury|executive|vip|premium/i,
    headline: "Arrive in effortless luxury.",
    description: "Refined cabins, quiet comfort, and flagship presence for executive travel, weddings, and special occasions.",
    highlights: ["Executive comfort", "Signature interiors", "Priority support"],
  },
  {
    match: /suv|4x4|offroad|crossover/i,
    headline: "Built for every road ahead.",
    description: "Spacious seating, generous luggage room, and confident ground clearance for family trips and weekend escapes.",
    highlights: ["Spacious seating", "All-road confidence", "Long-trip comfort"],
  },
  {
    match: /sedan|saloon/i,
    headline: "Smooth, smart everyday driving.",
    description: "Balanced fuel efficiency and poised handling for city meetings, airport pickups, and daily plans.",
    highlights: ["City-ready agility", "Fuel-smart", "Quiet cabin"],
  },
  {
    match: /economy|compact|hatchback|budget/i,
    headline: "Light on fuel, ready to go.",
    description: "Easy parking, low running costs, and dependable performance for quick errands and solo trips.",
    highlights: ["Fuel-efficient", "Easy parking", "Great value"],
  },
  {
    match: /van|mpv|minivan|bus/i,
    headline: "Room for the whole crew.",
    description: "Generous passenger space and smooth highway comfort for group travel, tours, and family events.",
    highlights: ["Group seating", "Extra luggage space", "Smooth highway ride"],
  },
]

function getCategoryShowcase(categoryName = "") {
  const cleanName = categoryName.trim()
  const matched = CATEGORY_COPY.find((item) => item.match.test(cleanName))
  if (matched) return matched
  const label = cleanName || "Featured"
  return {
    headline: `Explore our ${label.toLowerCase()} collection.`,
    description: `Carefully inspected ${label.toLowerCase()} vehicles ready for city drives, business travel, and weekend getaways.`,
    highlights: ["Verified vehicles", "Flexible dates", "Instant booking"],
  }
}

const AUTOPLAY_MS = 5000
const AUTOPLAY_SECONDS = AUTOPLAY_MS / 1000
const FADE_MS = 450

export default function FeaturedCars() {
  const { cars, loading, error } = usePublishedCars()
  const [categories, setCategories] = useState([])
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [index, setIndex] = useState(0)
  const [fade, setFade] = useState(true)
  const [countdown, setCountdown] = useState(AUTOPLAY_SECONDS)
  const timerRef = useRef(null)
  const fadeTimeoutRef = useRef(null)
  const countdownRef = useRef(AUTOPLAY_SECONDS)

  useEffect(() => {
    if (!db) return
    return onSnapshot(query(collection(db, "carCategories")), (snapshot) => {
      setCategories(
        snapshot.docs
          .map((docItem) => ({ id: docItem.id, ...docItem.data() }))
          .filter((cat) => cat.isActive !== false && cat.name),
      )
    })
  }, [])

  const categoryItems = useMemo(() => {
    const map = new Map()
    for (const cat of categories) {
      map.set(cat.id, { id: cat.id, name: cat.name, count: 0 })
    }
    for (const item of cars) {
      const id = item.categoryId || item.categoryName
      const name = item.categoryName
      if (!id || !name) continue
      const existing = map.get(id)
      if (existing) {
        existing.count += 1
      } else {
        map.set(id, { id, name, count: 1 })
      }
    }
    return Array.from(map.values())
  }, [categories, cars])

  const featuredCars = useMemo(() => {
    if (selectedCategory !== "all") {
      return cars.filter(
        (item) => item.categoryId === selectedCategory || item.categoryName === selectedCategory,
      )
    }
    const seenCategories = new Set()
    const categoryFeaturedCars = cars.filter((car) => {
      const categoryKey = car.categoryId || car.categoryName || car.id
      if (seenCategories.has(categoryKey)) return false
      seenCategories.add(categoryKey)
      return true
    })
    const featuredIds = new Set(categoryFeaturedCars.map((car) => car.id))
    const remainingCars = cars.filter((car) => !featuredIds.has(car.id))
    return [...categoryFeaturedCars, ...remainingCars]
  }, [cars, selectedCategory])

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
  }, [featuredCars.length, selectedCategory])

  const car = featuredCars[index]
  const categoryName = car?.categoryName || "Featured"
  const showcase = getCategoryShowcase(categoryName)

  return (
    <section
      aria-labelledby="featured-cars-heading"
      className="relative min-h-[520px] w-full overflow-hidden bg-[#111310] text-white"
    >
      {/* Top-left car image fading away toward the right */}
      {!loading && (
        <div
          className="pointer-events-none absolute left-0 top-0 h-full w-full transition-opacity md:w-[68%]"
          style={{
            opacity: fade ? 1 : 0,
            transitionDuration: `${FADE_MS}ms`,
            WebkitMaskImage: "linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.65) 48%, transparent 100%)",
            maskImage: "linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.65) 48%, transparent 100%)",
          }}
        >
          {car?.image ? (
            <img src={car.image} alt="" className="size-full object-cover object-left-top" />
          ) : (
            <div className="flex size-full items-center justify-start pl-16 text-white/15">
              <CarFront size={140} strokeWidth={1} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111310] via-[#111310]/45 to-[#111310]/30" />
        </div>
      )}

      {/* Content aligned to the darker right side */}
      <div className="relative z-10 mx-auto flex min-h-[480px] w-full max-w-7xl items-center justify-end px-6 py-12 md:px-10 md:py-16 lg:px-16">
        <div className="flex w-full flex-col justify-between gap-8 md:w-[54%] lg:w-[48%]">
          <div
            className="space-y-4 transition-opacity"
            style={{ opacity: fade ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
            aria-live="polite"
          >
            {loading ? (
              <div className="h-28 w-72 animate-pulse rounded-xl bg-white/10" />
            ) : car ? (
              <>
                <p className="font-display text-4xl font-bold leading-none tracking-tight bg-gradient-to-r from-white via-[#d3e5c2] to-[#76945e] bg-clip-text text-transparent sm:text-5xl lg:text-6xl">
                  {categoryName}
                </p>
                <h3 className="font-display text-xl font-medium leading-snug tracking-tight text-white sm:text-2xl">
                  {showcase.headline}
                </h3>
                <p className="max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
                  {showcase.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-white/80">
                  {showcase.highlights.map((item) => (
                    <span key={item} className="inline-flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-[#87A96B]" aria-hidden="true" />
                      {item}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-white">
                <h3 className="mb-2 text-xl font-semibold">Find a car for every occasion</h3>
                <p className="text-sm leading-relaxed text-white/70">
                  {error || "New vehicles will appear here as soon as they are available."}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            {car ? (
              <Link
                href={`/Explore?category=${encodeURIComponent(categoryName)}`}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#111310] transition-colors hover:bg-[#e8eee1] sm:text-sm"
              >
                Explore {categoryName} <ArrowUpRight size={15} />
              </Link>
            ) : (
              <span />
            )}

            {featuredCars.length > 1 && (
              <div className="flex items-center gap-2.5">
                <span
                  className="relative inline-flex size-8 items-center justify-center"
                  role="img"
                  aria-label={`${countdown} seconds until next category`}
                >
                  <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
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
                  <span className="text-[11px] tabular-nums text-white/90">{String(countdown).padStart(2, "0")}</span>
                </span>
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
        </div>
      </div>
    </section>
  )
}
