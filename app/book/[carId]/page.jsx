"use client"
import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { collection, onSnapshot, query } from "firebase/firestore"
import { ArrowLeft, CarFront, CircleCheck, Mail, MapPin, Phone, UserRound } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { createBooking, getSingleDocument, getBookingsForCar } from "@/firebase/databaseOperations"
import { db } from "@/firebase/firebaseInit"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCarPricing } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"
import { sendEmailNotification } from "@/lib/email/client"
import { getPaymentProvider } from "@/lib/payment-methods"

export default function BookCarPage() {
  const router = useRouter()
  const params = useParams()
  const carId = params?.carId
  const { authUser, isFetchingAuthUser } = useAuth()

  const [car, setCar] = useState(null)
  const [paymentMethods, setPaymentMethods] = useState([])
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(true)
  const [paymentMethodsError, setPaymentMethodsError] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [rentalId, setRentalId] = useState(null)
  const [error, setError] = useState("")

  const today = new Date().toISOString().split("T")[0]
  const [form, setForm] = useState({
    startDate: today,
    endDate: "",
    notes: "",
    fullName: "",
    email: "",
    phoneNumber: "",
    location: "",
    paymentMethod: "",
  })

  useEffect(() => {
    if (!authUser) return
    setForm((current) => ({
      ...current,
      fullName: current.fullName || authUser.displayName || "",
      email: current.email || authUser.email || "",
      phoneNumber: current.phoneNumber || authUser.phoneNumber || "",
      location: current.location || authUser.location || "",
    }))
  }, [authUser])

  useEffect(() => {
    if (!isFetchingAuthUser && !authUser && carId) {
      router.replace(`/login?next=${encodeURIComponent(`/book/${carId}`)}`)
    }
  }, [authUser, isFetchingAuthUser, carId, router])

  useEffect(() => {
    if (!carId) return
    const fetchCar = async () => {
      const data = await getSingleDocument("cars", carId)
      setCar(data)
      setLoading(false)
    }
    fetchCar()
  }, [carId])

  useEffect(() => {
    if (!db) {
      setPaymentMethodsError("Payment methods are unavailable because Firebase is not configured.")
      setPaymentMethodsLoading(false)
      return
    }

    return onSnapshot(
      query(collection(db, "paymentMethods")),
      (snapshot) => {
        const availableMethods = snapshot.docs
          .map((methodDoc) => ({ id: methodDoc.id, ...methodDoc.data() }))
          .filter((method) => method.name?.trim() && method.number?.trim())
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
        setPaymentMethods(availableMethods)
        setPaymentMethodsError("")
        setPaymentMethodsLoading(false)
      },
      (snapshotError) => {
        console.error("[RentalRequest] Unable to load payment methods:", snapshotError)
        setPaymentMethodsError("Could not load payment methods. Please try again later.")
        setPaymentMethodsLoading(false)
      },
    )
  }, [])

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const calcDays = () => {
    if (!form.startDate || !form.endDate) return 0
    const start = new Date(form.startDate)
    const end = new Date(form.endDate)
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : 0
  }

  const days = calcDays()
  const pricePerDay = car ? getCarPricing(car).pricePerDay : 0
  const totalCost = days * pricePerDay
  const selectedPaymentMethod = paymentMethods.find(
    (method) => method.id === form.paymentMethod || method.name === form.paymentMethod,
  )
  const selectedPaymentProvider = getPaymentProvider(selectedPaymentMethod)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    if (!form.startDate || !form.endDate) { setError("Please select both start and end dates."); return }
    if (days <= 0) { setError("End date must be after start date."); return }
    if (!authUser) { setError("You must be signed in to book."); return }
    if (![form.fullName, form.email, form.phoneNumber, form.location].every((value) => value.trim())) {
      setError("Please complete all contact information.")
      return
    }
    if (!selectedPaymentMethod) {
      setError("Please choose an available payment method.")
      return
    }

    const existingBookings = await getBookingsForCar(carId)
    const overlapping = existingBookings.some((booking) => {
      if (["cancelled", "completed"].includes(booking.status)) return false
      return form.startDate < booking.endDate && form.endDate > booking.startDate
    })
    if (overlapping) { setError("This car is already rented during part of those dates."); return }

    setSubmitting(true)
    try {
      const bookingData = {
        carId,
        carBrand: car?.brand || car?.name || "Unknown",
        carImage: car?.image || "",
        pricePerDay,
        discountPercent: car?.discountPercent || 0,
        totalCost,
        days,
        startDate: form.startDate,
        endDate: form.endDate,
        notes: form.notes,
        userId: authUser.uid,
        userEmail: form.email.trim(),
        userName: form.fullName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        location: form.location.trim(),
        paymentMethod: selectedPaymentMethod.name,
        paymentProvider: selectedPaymentProvider?.label || selectedPaymentMethod.providerLabel || "",
        paymentLogo: selectedPaymentProvider?.logo || "",
        paymentNumber: selectedPaymentMethod.number.trim(),
        status: "pending",
        paymentStatus: "unpaid",
      }
      const result = await createBooking(bookingData)
      if (result.success) {
        setRentalId(result.id)
        setSuccess(true)
        void sendEmailNotification({
          type: "booking_created",
          rental: { id: result.id, ...bookingData },
          car: { ownerEmail: car?.ownerEmail || "", ownerName: car?.ownerName || "" },
        })
      } else {
        setError("Rental request failed. Please try again.")
      }
    } catch (err) {
      setError("Something went wrong. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || isFetchingAuthUser || !authUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800" />
      </div>
    )
  }

  if (!car) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-sm rounded-none p-8 text-center shadow-none">
          <CardTitle>Car not found</CardTitle>
          <CardDescription className="mt-2">This car may no longer be available.</CardDescription>
          <Button className="mt-4 rounded-none shadow-none" onClick={() => router.push("/Explore")}>Browse Cars</Button>
        </Card>
      </div>
    )
  }

  if (success) {
    return (
      <main className="min-h-screen bg-[#fafafa] px-4 py-8 text-neutral-950 sm:py-12">
        <section className="mx-auto max-w-2xl space-y-6 rounded-none border border-neutral-200 bg-white p-6 text-center sm:p-10">
          <div className="mx-auto flex size-14 items-center justify-center rounded-none border border-amber-200 bg-amber-50 text-[#FFC20E]">
            <CircleCheck className="size-7 text-neutral-950" />
          </div>
          <div>
            <span className="mb-2 inline-block rounded-none bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-900">
              Rental request sent
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">We received your rental request</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600">
              Thanks, {authUser?.displayName || "there"}. We’ll review your dates and confirm the rental.
            </p>
          </div>

          <div className="space-y-3 rounded-none border border-neutral-200 bg-neutral-50 p-4 text-left text-sm sm:p-5">
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-2">
              <span className="text-neutral-500">Reference</span>
              <span className="font-mono font-semibold">{rentalId}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-2">
              <span className="text-neutral-500">Rental car</span>
              <span className="text-right font-semibold">{car.brand}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-2">
              <span className="text-neutral-500">Rental period</span>
              <span className="text-right font-semibold">{form.startDate} – {form.endDate}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-2">
              <span className="text-neutral-500">Payment method</span>
              <span className="text-right font-semibold">{selectedPaymentMethod?.name || "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-2">
              <span className="text-neutral-500">Payment number</span>
              <span className="text-right font-semibold">{selectedPaymentMethod?.number || "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-neutral-500">Estimated total</span>
              <span className="font-bold">{formatTSh(totalCost)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            {rentalId && (
              <Button className="w-full rounded-none bg-[#7A9B5F] text-white shadow-none hover:bg-[#6b8953] sm:flex-1" onClick={() => router.push(`/invoices/${rentalId}`)}>
                View invoice
              </Button>
            )}
            <Button variant="outline" className="w-full rounded-none shadow-none sm:flex-1" onClick={() => router.push("/account")}>View My Rentals</Button>
          </div>
          <button type="button" onClick={() => router.push("/Explore")} className="text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-900">
            Explore more cars
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#fafafa] text-neutral-950">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-6 flex items-center">
          <Button variant="ghost" size="sm" onClick={() => router.back()} className="gap-2 rounded-none shadow-none text-neutral-600 hover:text-neutral-950">
            <ArrowLeft className="size-4" /> Back to cars
          </Button>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="space-y-5 rounded-none border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-3">
              <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-none bg-neutral-100">
                {car.image
                  ? <img src={car.image} alt={car.brand} className="size-full object-cover" />
                  : <CarFront className="size-12 text-neutral-400" />}
              </div>
              <div>
                <span className="text-xs text-neutral-500">Rental vehicle</span>
                <h1 className="mt-0.5 text-xl font-bold leading-snug text-neutral-950">{car.brand || car.name}</h1>
                {car.model && <p className="mt-1 text-sm text-neutral-600">{car.model}</p>}
                {car.status && (
                  <Badge variant={car.status === "available" ? "default" : "secondary"} className="mt-2 rounded-none capitalize">
                    {car.status}
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-none border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center justify-between text-sm text-neutral-600">
                <span>Daily rate</span>
                <span className="font-medium text-neutral-900">{formatTSh(pricePerDay)}</span>
              </div>
              {days > 0 && (
                <div className="flex items-center justify-between text-sm text-neutral-600">
                  <span>Duration</span>
                  <span className="font-medium text-neutral-900">{days} day{days === 1 ? "" : "s"}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3 border-t border-neutral-200 pt-3">
                <span className="font-bold text-neutral-950">Estimated total</span>
                <span className="text-xl font-bold text-neutral-950">{days > 0 ? formatTSh(totalCost) : "Select dates"}</span>
              </div>
            </div>

            <div className="space-y-3 border-t border-neutral-100 pt-4">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">How it works</h2>
              {[
                "Choose your pick-up and return dates.",
                "Send your rental request for review.",
                "We confirm availability and payment details.",
              ].map((step, index) => (
                <div key={step} className="flex items-start gap-2.5 text-sm text-neutral-600">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-none bg-neutral-100 text-[10px] font-bold text-neutral-700">{index + 1}</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>

            <div className="rounded-none border border-amber-200/70 bg-amber-50/60 p-3 text-xs text-amber-950">
              No payment is taken with this request. The rental team will confirm the next steps.
            </div>
          </section>

          <section className="rounded-none border border-neutral-200 bg-white p-5 sm:p-7 lg:col-span-7">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-neutral-950">Rental request details</h2>
                <p className="mt-1 text-sm text-neutral-500">Choose your dates and add any special instructions.</p>
              </div>

              <div className="space-y-3 rounded-none border border-neutral-200 bg-neutral-50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Your contact information</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { name: "fullName", label: "Full name", type: "text", icon: UserRound, autoComplete: "name" },
                    { name: "email", label: "Email address", type: "email", icon: Mail, autoComplete: "email" },
                    { name: "phoneNumber", label: "Phone number", type: "tel", icon: Phone, autoComplete: "tel" },
                    { name: "location", label: "Location", type: "text", icon: MapPin, autoComplete: "address-level2" },
                  ].map(({ name, label, type, icon: Icon, autoComplete }) => (
                    <div key={name} className="relative">
                      <Label htmlFor={name} className="sr-only">{label}</Label>
                      <Icon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
                      <Input
                        id={name}
                        name={name}
                        type={type}
                        autoComplete={autoComplete}
                        aria-label={label}
                        placeholder={label}
                        value={form[name]}
                        onChange={handleChange}
                        className="rounded-md border-neutral-300 pl-10 shadow-none"
                        required
                      />
                    </div>
                  ))}
                </div>
              </div>

              {error && (
                <Alert variant="destructive" className="rounded-none">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="startDate" className="text-xs font-semibold text-neutral-800">Pick-up date</Label>
                  <Input id="startDate" name="startDate" type="date" min={today} value={form.startDate} onChange={handleChange} className="rounded-md shadow-none" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="endDate" className="text-xs font-semibold text-neutral-800">Return date</Label>
                  <Input id="endDate" name="endDate" type="date" min={form.startDate || today} value={form.endDate} onChange={handleChange} className="rounded-md shadow-none" required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="payment-method" className="text-xs font-semibold text-neutral-800">Payment method</Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(value) => setForm((current) => ({ ...current, paymentMethod: value }))}
                  disabled={paymentMethodsLoading || paymentMethods.length === 0}
                >
                  <SelectTrigger id="payment-method" className="rounded-md shadow-none">
                    <SelectValue placeholder={paymentMethodsLoading ? "Loading payment methods…" : "Select a payment method"} />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map((method) => {
                      const providerInfo = getPaymentProvider(method)
                      return (
                        <SelectItem key={method.id} value={method.id}>
                          <span className="flex items-center gap-2">
                            {providerInfo?.logo && (
                              <img src={providerInfo.logo} alt="" className="h-4 w-7 shrink-0 object-contain" />
                            )}
                            <span>{method.name}</span>
                          </span>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
                <p className="text-xs text-neutral-500">
                  {paymentMethodsError || (paymentMethods.length === 0 && !paymentMethodsLoading
                    ? "No payment methods with a configured number are available yet. Please contact the rental team."
                    : "The rental team will confirm payment after reviewing your request.")}
                </p>
                {selectedPaymentMethod && (
                  <div className="flex items-center gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2">
                    {selectedPaymentProvider?.logo && (
                      <img
                        src={selectedPaymentProvider.logo}
                        alt={selectedPaymentProvider.label || selectedPaymentMethod.name}
                        className="h-7 w-11 shrink-0 rounded border bg-white object-contain p-0.5"
                      />
                    )}
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-neutral-800">{selectedPaymentMethod.name}</p>
                      <p className="text-neutral-600">Pay to: {selectedPaymentMethod.number}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes" className="text-xs font-semibold text-neutral-800">Notes or special instructions (optional)</Label>
                <Input id="notes" name="notes" placeholder="Add any details the rental team should know" value={form.notes} onChange={handleChange} className="rounded-md shadow-none" />
              </div>

              <div className="flex flex-col gap-3 border-t border-neutral-100 pt-5 sm:flex-row">
                <Button type="button" variant="outline" className="w-full rounded-none shadow-none sm:flex-1" onClick={() => router.back()}>Cancel</Button>
                <Button type="submit" disabled={submitting || paymentMethodsLoading || paymentMethods.length === 0} className="w-full rounded-none bg-[#7A9B5F] text-sm font-semibold text-white shadow-none hover:bg-[#6b8953] sm:flex-1">
                  {submitting ? "Sending request…" : "Send rental request"}
                </Button>
              </div>
              <p className="text-center text-xs text-neutral-400">No payment required now. We’ll confirm rental availability with you.</p>
            </form>
          </section>
        </div>
      </div>
    </main>
  )
}
