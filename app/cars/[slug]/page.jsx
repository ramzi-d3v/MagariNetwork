"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { AlertCircle, CalendarDays, CarFront, ChevronLeft, ChevronRight, Cog, Fuel, UserRound, Users } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { getMultipleDocsByFieldNames, getSingleDocument } from "@/firebase/databaseOperations"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import RentalDuration from "@/components/RentalDuration"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"
import { getRentalDuration } from "@/lib/rental-duration"

export default function CarDetailsPage() {
  const { slug } = useParams()
  const searchParams = useSearchParams()
  const { authUser, isFetchingAuthUser } = useAuth()
  const previewRequested = searchParams.get("preview") === "1"
  const requestedBookingId = searchParams.get("bookingId") || ""
  const isAdmin = Boolean(
    authUser?.isAdmin === true ||
    authUser?.role === "admin" ||
    authUser?.role === "super_admin"
  )
  const [car, setCar] = useState(null)
  const [adminBooking, setAdminBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [activeTab, setActiveTab] = useState("details")
  const galleryTrackRef = useRef(null)

  useEffect(() => {
    if (!slug || typeof slug !== "string") return
    setLoading(true)
    setCar(null)
    setError("")
    if (previewRequested && isFetchingAuthUser) return
    if (previewRequested && !isAdmin) {
      setError("Admin access is required to preview unpublished listings.")
      setLoading(false)
      return
    }

    let active = true
    const carId = slug.split("--", 1)[0]

    getSingleDocument("cars", carId).then((result) => {
      if (!active) return
      if (!result || (!previewRequested && !isAdmin && (result.isPublished !== true || result.status !== "available"))) {
        setError("This car is no longer available.")
      } else {
        setCar(result)
      }
      setLoading(false)
    }).catch((loadError) => {
      console.error("[CarDetails] Unable to load car:", loadError)
      if (!active) return
      setError("Unable to load this car right now.")
      setLoading(false)
    })

    return () => { active = false }
  }, [slug, previewRequested, isFetchingAuthUser, isAdmin])

  useEffect(() => {
    if (!isAdmin || !car?.id) {
      setAdminBooking(null)
      return
    }
    let active = true
    const loadBookingDetails = async () => {
      try {
        if (requestedBookingId) {
          const booking = await getSingleDocument("bookings", requestedBookingId)
          if (active && booking) {
            setAdminBooking(booking)
            return
          }
        }
        const carBookings = await getMultipleDocsByFieldNames("bookings", [{ fieldName: "carId", value: car.id }])
        if (!active) return
        const currentBooking = carBookings.find((item) => !["completed", "cancelled"].includes(item.status)) || carBookings[0] || null
        setAdminBooking(currentBooking)
      } catch {
        if (active) setAdminBooking(null)
      }
    }
    loadBookingDetails()
    return () => { active = false }
  }, [isAdmin, car?.id, requestedBookingId])

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  if (!car) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-3xl items-center px-4 py-12">
        <Card className="w-full">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="size-8 text-muted-foreground" />
            <h1 className="text-xl font-semibold">Car unavailable</h1>
            <p className="text-sm text-muted-foreground">{error || "This car is no longer available."}</p>
            <Button asChild variant="outline"><Link href="/Explore">Browse available cars</Link></Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const title = [car.brand || car.name, car.model].filter(Boolean).join(" ")
  const { originalPrice, pricePerDay, discountPercent, hasDiscount } = getCarPricing(car)
  const galleryImages = [...new Set(
    [car.image, ...(Array.isArray(car.images) ? car.images : [])]
      .filter((image) => typeof image === "string" && image.trim())
  )]
  const scrollGallery = (direction) => {
    const track = galleryTrackRef.current
    if (track) track.scrollBy({ left: direction * track.clientWidth * 0.7, behavior: "smooth" })
  }

  return (
    <main className="min-h-screen bg-white pb-12 text-[#242922]">
      {isAdmin && (previewRequested || adminBooking) && (
        <div className="border-b bg-[#f8faf7]/60">
          <div className="mx-auto flex w-[92%] max-w-[1100px] flex-col gap-4 py-4 sm:w-[81.5%]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55713e]">
                {adminBooking ? "Booking & Availability" : "Admin preview — not visible to customers"}
              </p>
              <div className="flex items-center gap-3 text-xs">
                {adminBooking && (
                  <Link href="/admin/bookings" className="font-medium text-muted-foreground transition-colors hover:text-foreground">
                    ← Back to rentals
                  </Link>
                )}
                <Link href="/admin/cars" className="font-medium text-muted-foreground transition-colors hover:text-foreground">
                  Car listings
                </Link>
              </div>
            </div>

            {adminBooking && (() => {
              const duration = getRentalDuration(adminBooking.startDate, adminBooking.endDate, adminBooking.days)
              const isOverdue = duration?.status === "expired"
              const availabilityText = ["completed", "cancelled"].includes(adminBooking.status)
                ? "Available now"
                : isOverdue
                  ? `Overdue by ${duration.daysOverdue}d (was due ${adminBooking.endDate})`
                  : adminBooking.endDate
                    ? `Free after ${adminBooking.endDate}`
                    : "Return date pending"

              return (
                <div className="grid gap-4 border-t border-[#e5ebe0] pt-3 text-xs sm:grid-cols-3 sm:gap-6">
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <CalendarDays className="size-3.5" />
                      When it will be free
                    </p>
                    <p className={`text-sm font-medium ${isOverdue ? "text-rose-700/90" : "text-foreground"}`}>
                      {availabilityText}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {adminBooking.startDate || "—"} → {adminBooking.endDate || "—"}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <UserRound className="size-3.5" />
                      Client
                    </p>
                    {adminBooking.userId ? (
                      <Link
                        href={`/account?userId=${encodeURIComponent(adminBooking.userId)}`}
                        className="block text-sm font-medium text-[#55713e] hover:underline"
                      >
                        {adminBooking.userName || "Client"}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium">{adminBooking.userName || "Guest"}</p>
                    )}
                    <p className="truncate text-[11px] text-muted-foreground">
                      {adminBooking.phoneNumber || "—"}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground">Status</span>
                      <span className="text-[11px] font-medium capitalize text-foreground">
                        {adminBooking.status || "pending"} · {adminBooking.paymentStatus || "unpaid"}
                      </span>
                    </div>
                    <RentalDuration rental={adminBooking} />
                  </div>
                </div>
              )
            })()}
          </div>
        </div>
      )}
      <header className="relative h-[254px] w-full overflow-hidden bg-[#71837b] sm:h-[34.65vw] sm:max-h-[440px]">
        {galleryImages[0]
          ? <img src={galleryImages[0]} alt={title} className="size-full object-cover object-center" />
          : <div className="flex size-full items-center justify-center text-white/80"><CarFront className="size-20" /></div>}
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/20" />
        {hasDiscount && <Badge className="absolute right-4 top-4 border-0 bg-black px-3 py-1 text-white hover:bg-black sm:right-8">Save {discountPercent}%</Badge>}
      </header>

      <div className="relative mx-auto grid w-[92%] max-w-[1100px] grid-cols-1 items-start gap-8 pb-6 sm:w-[81.5%] sm:grid-cols-[1.22fr_1fr] sm:gap-[8%]">
        <section className="min-w-0 pt-5 sm:pt-[14px]">
          <nav aria-label="Car details" className="mb-5 flex border-b border-[#eeeeea]">
            {[
              { id: "details", label: "DETAILS" },
              { id: "specifications", label: "SPECIFICATIONS" },
              { id: "rental", label: "RENTAL INFO" },
            ].map((tab) => (
              <button key={tab.id} type="button" aria-current={activeTab === tab.id ? "page" : undefined} onClick={() => setActiveTab(tab.id)} className={`w-1/3 border-b pb-2 text-[10px] tracking-[0.7px] transition-colors sm:text-xs ${activeTab === tab.id ? "border-[#424b3a] text-[#424b3a]" : "border-transparent text-[#9a9e93] hover:text-[#424b3a]"}`}>
                {tab.label}
              </button>
            ))}
          </nav>

          {activeTab === "details" && (
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  {car.categoryName && <p className="mb-2 text-xs font-medium uppercase tracking-[1.5px] text-[#8b9382]">{car.categoryName}</p>}
                  <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
                  {car.year && <p className="mt-1 text-sm text-neutral-500">{car.year}</p>}
                </div>
                <Badge variant="secondary" className="shrink-0 capitalize">{car.status || "available"}</Badge>
              </div>
              <p className="mt-6 whitespace-pre-line text-sm leading-7 text-neutral-600">
                {car.description || `Explore the ${title} and submit a rental request for your preferred dates.`}
              </p>
            </div>
          )}

          {activeTab === "specifications" && (
            <div className="grid grid-cols-2 gap-3 py-2">
              {[
                { label: "SEATS", value: car.seats, icon: Users },
                { label: "TRANSMISSION", value: car.transmission, icon: Cog },
                { label: "FUEL", value: car.fuel, icon: Fuel },
                { label: "MILEAGE", value: car.mileage, icon: CarFront },
                { label: "YEAR", value: car.year, icon: CarFront },
              ].filter((item) => item.value).map(({ label, value, icon: Icon }) => (
                <div key={label} className={`flex min-h-20 items-center gap-3 py-3 ${label === "SEATS" || label === "TRANSMISSION" ? "border-b border-[#eeeeea]" : ""}`}>
                  <Icon className="size-4 shrink-0 text-[#9aa58d]" />
                  <div>
                    <p className="text-[9px] tracking-[1px] text-neutral-400">{label}</p>
                    <p className="mt-1 text-sm font-medium capitalize text-neutral-800">{value}{label === "SEATS" ? " seats" : ""}</p>
                  </div>
                </div>
              ))}
              {![car.seats, car.transmission, car.fuel, car.mileage, car.year].some(Boolean) && <p className="col-span-2 py-8 text-sm text-neutral-500">Specifications are not available for this vehicle.</p>}
            </div>
          )}

          {activeTab === "rental" && (
            <div className="space-y-4 py-2 text-sm leading-6 text-neutral-600">
              <p>Choose your pick-up and return dates when you request this rental. We’ll confirm availability before the rental is finalized.</p>
              <p>The daily rate is {formatTSh(pricePerDay)}. Your total is calculated from the selected rental duration.</p>
              <p>No payment is taken when you submit a request.</p>
            </div>
          )}

          {galleryImages.length > 0 && (
            <section aria-label="Car photo gallery" className="mt-9 border-t border-[#eeeeea] pt-6">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[1.4px] text-[#8b9382]">Gallery</p>
                  <h2 className="mt-1 text-lg font-medium">Take a closer look</h2>
                </div>
              </div>
              <div
                ref={galleryTrackRef}
                className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
                style={{ scrollbarWidth: "none" }}
              >
                {galleryImages.map((image, index) => (
                  <div
                    key={image}
                    className="group relative w-[68%] shrink-0 snap-start overflow-hidden rounded-sm bg-[#eef0eb] sm:w-[66%]"
                  >
                    <img src={image} alt={`${title} photo ${index + 1}`} className="aspect-[1.32] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  </div>
                ))}
              </div>
              {galleryImages.length > 1 && (
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" aria-label="Scroll gallery left" onClick={() => scrollGallery(-1)} className="flex size-9 items-center justify-center rounded-full border border-[#dfe5d9] text-[#424b3a] transition hover:bg-[#f2f5ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A9B5F]">
                    <ChevronLeft className="size-4" />
                  </button>
                  <button type="button" aria-label="Scroll gallery right" onClick={() => scrollGallery(1)} className="flex size-9 items-center justify-center rounded-full border border-[#dfe5d9] text-[#424b3a] transition hover:bg-[#f2f5ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A9B5F]">
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
            </section>
          )}
        </section>

        <aside className="relative z-10 bg-[#f2f5ed]/95 px-6 pb-7 pt-6 sm:-mt-[56px] sm:px-7 sm:pb-9 sm:pt-8">
          <h2 className="flex items-center gap-2 border-b border-[#dfe5d9] pb-3 text-base font-semibold tracking-tight text-[#424b3a]">
            Rental overview
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
            <div>
              <p className="text-[10px] tracking-[1px] text-[#7a8574]">DAILY RATE</p>
              {hasDiscount && <p className="mt-1 text-xs text-neutral-500 line-through">{formatTSh(originalPrice)}</p>}
              <p className="mt-1 text-xl font-light tracking-tight sm:text-2xl">{formatTSh(pricePerDay)}</p>
            </div>
            <div>
              <p className="text-[10px] tracking-[1px] text-[#7a8574]">AVAILABILITY</p>
              <p className="mt-2 text-sm font-medium capitalize">{car.status || "Available"}</p>
            </div>
            {car.seats && <div><p className="text-[10px] tracking-[1px] text-[#7a8574]">CAPACITY</p><p className="mt-1 text-sm">{car.seats} seats</p></div>}
            {car.transmission && <div><p className="text-[10px] tracking-[1px] text-[#7a8574]">TRANSMISSION</p><p className="mt-1 text-sm capitalize">{car.transmission}</p></div>}
            {car.fuel && <div><p className="text-[10px] tracking-[1px] text-[#7a8574]">FUEL</p><p className="mt-1 text-sm capitalize">{car.fuel}</p></div>}
            {car.year && <div><p className="text-[10px] tracking-[1px] text-[#7a8574]">YEAR</p><p className="mt-1 text-sm">{car.year}</p></div>}
          </div>
          {hasDiscount && <p className="mt-5 text-xs font-medium text-[#55713e]">{discountPercent}% off the original daily rate</p>}
          {previewRequested ? (
            <p className="mt-6 text-center text-xs leading-5 text-amber-800">Booking is disabled in admin preview. Approve and publish this listing to make it available to customers.</p>
          ) : (
            <>
              <Button asChild className="mt-6 w-full bg-[#7A9B5F] text-white shadow-sm hover:bg-[#6b8953] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7A9B5F]" size="lg">
                <Link href={`/book/${car.id}`}>Request this rental</Link>
              </Button>
              <p className="mt-3 text-center text-xs leading-5 text-neutral-500">No payment required now. We’ll confirm availability with you.</p>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
