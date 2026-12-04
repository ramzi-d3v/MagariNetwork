"use client"

import { useRef } from "react"
import Link from "next/link"
import { AlertCircle, ArrowLeft, ArrowRight, CarFront } from "lucide-react"
import Carcard from "./Carcard"
import { Button } from "./ui/button"
import { Card, CardContent } from "./ui/card"
import { usePublishedCars } from "@/lib/usePublishedCars"

export default function Explore() {
  const { cars, loading, error } = usePublishedCars()
  const carouselRef = useRef(null)

  const scrollCars = (direction) => {
    if (!carouselRef.current) return
    carouselRef.current.scrollBy({
      left: direction * carouselRef.current.clientWidth * 0.8,
      behavior: "smooth",
    })
  }

  return (
    <section className="w-full mt-20 bg-[#f4f6f1] px-4 pb-12 pt-10 md:px-8">
      <div className="mx-auto  max-w-7xl">
      <div className="mb-8 flex flex-col items-center text-center">
        <h2 className="font-display mb-3 text-3xl font-semibold tracking-tight md:text-5xl">Explore our fleet</h2>
        <p className="max-w-2xl text-gray-600">
          Find a car for your next journey. The latest vehicles from our fleet are shown here.
        </p>
      </div>

      {error ? (
        <Card className="mx-auto max-w-lg">
          <CardContent className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <AlertCircle className="size-4" />{error}
          </CardContent>
        </Card>
      ) : loading ? (
        <div className="flex justify-center py-12">
          <div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" />
        </div>
      ) : cars.length === 0 ? (
        <Card className="mx-auto max-w-lg">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <CarFront className="size-8 text-muted-foreground" />
            <p className="font-medium">No cars available yet</p>
            <p className="text-sm text-muted-foreground">New listings will appear here as soon as they are published.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="relative">
          {cars.length > 1 && (
            <div className="mb-4 flex justify-end gap-2">
              <Button variant="outline" size="icon" aria-label="Scroll cars left" onClick={() => scrollCars(-1)}>
                <ArrowLeft className="size-4" />
              </Button>
              <Button variant="outline" size="icon" aria-label="Scroll cars right" onClick={() => scrollCars(1)}>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          )}
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {cars.map((car) => (
              <div key={car.id} className="flex w-[min(82vw,22rem)] shrink-0 snap-start justify-center sm:w-[min(48vw,22rem)] lg:w-[calc((100%-2.5rem)/3)]">
                <Carcard car={car} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 flex justify-center">
        <Button asChild variant="outline">
          <Link href="/Explore">View all available cars</Link>
        </Button>
      </div>
      </div>
    </section>
  )
}
