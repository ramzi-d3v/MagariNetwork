"use client"

import Link from "next/link"
import { CarFront } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { usePublishedCars } from "@/lib/usePublishedCars"

const STACK_CARDS = [
  { rotate: "-5deg", translateX: "22%", translateY: "-8%", opacity: 0.45, zIndex: 1 },
  { rotate: "4deg", translateX: "8%", translateY: "-2%", opacity: 0.9, zIndex: 2 },
  { rotate: "-1.5deg", translateX: "-6%", translateY: "0%", opacity: 1, zIndex: 4 },
  { rotate: "3.5deg", translateX: "4%", translateY: "2%", opacity: 0.95, zIndex: 3 },
  { rotate: "-4deg", translateX: "18%", translateY: "6%", opacity: 0.5, zIndex: 1 },
]

export default function ListYourCarSection() {
  const { authUser, isPartner, isAdmin } = useAuth()
  const { cars } = usePublishedCars()
  const carsWithImages = cars.filter((car) => car.image)
  const ctaHref = authUser && (isPartner() || isAdmin()) ? "/partner" : "/signup?role=partner"

  return (
    <section
      aria-labelledby="list-your-car-heading"
      className="w-full overflow-hidden bg-white px-4 py-14 sm:px-8 sm:py-20 lg:px-12"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
        {/* Left column */}
        <div className="max-w-xl space-y-6">
          <p className="text-sm font-medium tracking-wide text-[#777b77]">
            Partner with <span className="font-semibold text-[#111310]">Magari</span>
          </p>

          <h2
            id="list-your-car-heading"
            className="font-display text-4xl font-semibold leading-[1.06] tracking-tight text-[#111310] sm:text-5xl lg:text-6xl"
          >
            List your car for rental
            <span className="mt-1 block font-medium text-[#777b77]">earn on every trip</span>
          </h2>

          <p className="max-w-md text-base leading-relaxed text-[#777b77] sm:text-lg">
            Turn your parked vehicle into steady rental income. Set your daily rate, manage availability, and get verified renters with full admin review.
          </p>

          <div className="pt-2">
            <Link
              href={ctaHref}
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#111310] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#2a2e28]"
            >
              List your car for rental
            </Link>
          </div>
        </div>

        {/* Right column: cascading photo stack */}
        <div className="relative mx-auto flex w-full max-w-md flex-col items-center justify-center py-4 lg:max-w-none">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-white to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-white to-transparent" />

          <div className="flex w-full max-w-[290px] flex-col items-center -space-y-6 sm:max-w-[330px] sm:-space-y-8">
            {STACK_CARDS.map((cardStyle, index) => {
              const car = carsWithImages.length
                ? carsWithImages[index % carsWithImages.length]
                : null

              return (
                <div
                  key={index}
                  style={{
                    transform: `translateX(${cardStyle.translateX}) translateY(${cardStyle.translateY}) rotate(${cardStyle.rotate})`,
                    opacity: cardStyle.opacity,
                    zIndex: cardStyle.zIndex,
                  }}
                  className="aspect-[16/9] w-[74%] overflow-hidden rounded-xl border border-black/5 bg-[#eef2ea] shadow-[0_12px_28px_rgba(17,19,16,0.12)] transition-transform duration-300"
                >
                  {car?.image ? (
                    <img
                      src={car.image}
                      alt={[car.brand, car.model].filter(Boolean).join(" ") || "Listed vehicle"}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-[#8b987d]">
                      <CarFront className="size-10" strokeWidth={1.3} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
