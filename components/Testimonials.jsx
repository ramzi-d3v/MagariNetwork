"use client"

import { useEffect, useState } from "react"
import { CarFront, ChevronLeft, ChevronRight, Star } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { usePublishedCars } from "@/lib/usePublishedCars"

const testimonials = [
  {
    quote: "Finding the right SUV for our family trip to Arusha took less than five minutes. Pickup was right on time and the car felt brand new.",
    name: "Amina Hassan",
    role: "Verified renter · Dar es Salaam",
  },
  {
    quote: "Booking was effortless and transparent from start to finish. Clean interior, smooth drive, and clear communication throughout the weekend.",
    name: "David Mwamba",
    role: "Verified renter · Dodoma",
  },
  {
    quote: "We rented a 4x4 for a coastal getaway and couldn't have asked for a better experience. Reliable vehicle and instant digital receipt.",
    name: "Neema Joseph",
    role: "Verified renter · Zanzibar",
  },
]

const galleryColumns = [
  { offset: 36, photos: 2 },
  { offset: 18, photos: 3 },
  { offset: 36, photos: 1 },
  { offset: 0, photos: 1 },
  { offset: 0, photos: 1 },
  { offset: 36, photos: 1 },
  { offset: 18, photos: 3 },
  { offset: 36, photos: 2 },
]

function CarGallery() {
  const { cars } = usePublishedCars()
  const carsWithImages = cars.filter((car) => car.image)

  return (
    <div className="relative h-[clamp(240px,32vw,420px)] w-full">
      <div className="grid h-full grid-cols-8 gap-1.5 sm:gap-3">
        {galleryColumns.map((column, columnIndex) => (
          <div
            key={columnIndex}
            className="flex min-w-0 flex-col gap-1.5 overflow-hidden sm:gap-3"
            style={{ marginTop: `${column.offset}%`, height: `${100 - column.offset}%` }}
          >
            {Array.from({ length: column.photos }, (_, photoIndex) => {
              const car = carsWithImages.length
                ? carsWithImages[(columnIndex + photoIndex) % carsWithImages.length]
                : null

              return (
                <div key={photoIndex} className="min-h-0 flex-1 overflow-hidden rounded-md bg-[#e7ebe3] sm:rounded-xl">
                  {car?.image ? (
                    <img src={car.image} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-[#9ba58f]">
                      <CarFront className="size-5 sm:size-8" strokeWidth={1.3} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-white via-white/85 to-transparent" aria-hidden="true" />
      <header className="absolute inset-x-2 bottom-2 flex flex-col items-center text-center sm:bottom-4">
        <span className="rounded-full border border-[#d1d1d1] bg-white px-3 py-1 text-[10px] font-medium text-[#55713e] sm:text-xs">
          Testimonials
        </span>
        <h2 id="testimonials-heading" className="font-display mb-0 mt-2 text-2xl font-semibold leading-tight tracking-tight text-[#111310] sm:text-4xl">
          Trusted by renters
        </h2>
        <p className="m-0 text-sm font-medium leading-tight text-[#777b77] sm:text-lg">
          for every kind of journey
        </p>
      </header>
    </div>
  )
}

export default function Testimonials() {
  const [[activeIndex, direction], setSlide] = useState([0, 1])
  const [paused, setPaused] = useState(false)

  const goTo = (nextIndex, nextDirection) => {
    const wrapped = (nextIndex + testimonials.length) % testimonials.length
    setSlide([wrapped, nextDirection])
  }

  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      setSlide(([current]) => [(current + 1) % testimonials.length, 1])
    }, 4500)
    return () => clearInterval(timer)
  }, [paused])

  const activeItem = testimonials[activeIndex]
  const initial = activeItem.name.charAt(0).toUpperCase()

  return (
    <section aria-labelledby="testimonials-heading" className="w-full bg-white px-4 py-4 sm:py-6">
      <div className="w-full bg-white px-4 pb-8 pt-6 sm:px-8 sm:pb-10 sm:pt-8">
        <CarGallery />

        <div
          className="mx-auto max-w-3xl pt-8 text-center sm:pt-10"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="flex items-center justify-between gap-3 sm:gap-6">
            <button
              type="button"
              aria-label="Previous testimonial"
              onClick={() => goTo(activeIndex - 1, -1)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#e3e7de] bg-white text-[#4f544e] transition-colors hover:border-[#71855d] hover:text-[#111310]"
            >
              <ChevronLeft className="size-4" />
            </button>

            <div className="min-h-[190px] flex-1 overflow-hidden flex items-center justify-center">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.article
                  key={activeIndex}
                  custom={direction}
                  initial={{ opacity: 0, x: direction > 0 ? 36 : -36 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction > 0 ? -36 : 36 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="flex max-w-xl flex-col items-center text-center"
                >
                  <div aria-label="5 out of 5 stars" className="mb-3 flex justify-center gap-1 text-[#d5ac43]">
                    {Array.from({ length: 5 }, (_, starIndex) => (
                      <Star key={starIndex} className="size-3.5 fill-current" strokeWidth={1} />
                    ))}
                  </div>
                  <blockquote className="mb-5 text-base leading-relaxed text-[#4f544e] sm:text-lg">
                    “{activeItem.quote}”
                  </blockquote>
                  <div className="flex items-center justify-center gap-3 text-left">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#eef3e9] text-sm font-semibold text-[#71855d]">
                      {initial}
                    </span>
                    <div>
                      <p className="m-0 text-xs font-semibold leading-4 text-[#111310]">{activeItem.name}</p>
                      <p className="m-0 text-[11px] leading-4 text-[#777b77]">{activeItem.role}</p>
                    </div>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>

            <button
              type="button"
              aria-label="Next testimonial"
              onClick={() => goTo(activeIndex + 1, 1)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#e3e7de] bg-white text-[#4f544e] transition-colors hover:border-[#71855d] hover:text-[#111310]"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2" role="tablist" aria-label="Testimonial slides">
            {testimonials.map((item, index) => (
              <button
                key={item.name}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-label={`Show testimonial from ${item.name}`}
                onClick={() => goTo(index, index > activeIndex ? 1 : -1)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === activeIndex ? "w-6 bg-[#71855d]" : "w-1.5 bg-[#d6dcd0] hover:bg-[#b5c2a8]"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
