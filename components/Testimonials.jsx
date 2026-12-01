"use client"

import { CarFront, Star } from "lucide-react"
import { usePublishedCars } from "@/lib/usePublishedCars"

const testimonials = [
  {
    quote: "Add a verified renter quote about finding the right car for their trip.",
    name: "Sample renter",
    role: "Replace with a real customer",
  },
  {
    quote: "Add a verified renter quote about the booking process and vehicle condition.",
    name: "Sample renter",
    role: "Replace with a real customer",
  },
  {
    quote: "Add a verified renter quote about a favorite drive or weekend getaway.",
    name: "Sample renter",
    role: "Replace with a real customer",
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
        <h2 id="testimonials-heading" className="mb-0 mt-2 text-xl font-semibold leading-tight tracking-tight text-[#111310] sm:text-3xl">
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
  return (
    <section aria-labelledby="testimonials-heading" className="w-full bg-white px-4 py-4 sm:py-6">
      <div className="w-full bg-white px-4 pb-8 pt-6 sm:px-8 sm:pb-10 sm:pt-8">
        <CarGallery />
        <div className="grid w-full grid-cols-1 gap-6 pt-8 sm:grid-cols-3 sm:gap-8 sm:pt-10 lg:gap-12">
          {testimonials.map(({ quote, name, role }, index) => (
            <article key={index} className="flex flex-col items-start">
              <div className="mb-2 flex items-center gap-2">
                <div aria-label="Sample rating" className="flex gap-0.5 text-[#d5ac43]">
                  {Array.from({ length: 5 }, (_, starIndex) => (
                    <Star key={starIndex} className="size-3 fill-current" strokeWidth={1} />
                  ))}
                </div>
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Sample</span>
              </div>
              <blockquote className="mb-4 mt-1 text-sm leading-relaxed text-[#777b77]">
                “{quote}”
              </blockquote>
              <div className="mt-auto flex items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded-full bg-[#eef3e9] text-sm font-semibold text-[#71855d]">
                  S
                </span>
                <div>
                  <p className="m-0 text-xs font-semibold leading-4 text-[#111310]">{name}</p>
                  <p className="m-0 text-[10px] leading-4 text-[#777b77]">{role}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
