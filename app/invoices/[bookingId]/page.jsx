"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { doc, getDoc } from "firebase/firestore"
import { ArrowLeft, Printer } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { Button } from "@/components/ui/button"
import { formatTSh } from "@/lib/currency"
import { getPaymentProvider } from "@/lib/payment-methods"

function getDate(value) {
  if (!value) return null
  const date = value?.toDate ? value.toDate() : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatInvoiceDate(value) {
  const date = getDate(value)
  return date ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date).toUpperCase() : "—"
}

export default function InvoicePage() {
  const { bookingId } = useParams()
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [rental, setRental] = useState(null)
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    if (!isFetchingAuthUser && !authUser) router.replace("/login")
  }, [authUser, isFetchingAuthUser, router])

  useEffect(() => {
    if (!authUser || !bookingId || !db) return
    let active = true

    const loadInvoice = async () => {
      try {
        const snapshot = await getDoc(doc(db, "bookings", bookingId))
        if (!active) return
        if (!snapshot.exists()) {
          setUnavailable(true)
        } else {
          const data = { id: snapshot.id, ...snapshot.data() }
          if (!isAdmin() && data.userId !== authUser.uid) {
            setUnavailable(true)
          } else {
            setRental(data)
          }
        }
        setLoading(false)
      } catch (error) {
        console.error("loadInvoice error:", error)
        if (active) {
          setUnavailable(true)
          setLoading(false)
        }
      }
    }

    loadInvoice()
    return () => { active = false }
  }, [authUser, bookingId, isAdmin])

  if (isFetchingAuthUser || loading) {
    return <div className="flex min-h-screen items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  const backHref = isAdmin() ? "/admin/bookings" : "/account"
  if (unavailable || !rental) {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">Receipt unavailable</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          A rental receipt is issued after payment is recorded. If this rental is already paid, contact the rental team for help.
        </p>
        <Button asChild variant="outline"><Link href={backHref}>Go back</Link></Button>
      </main>
    )
  }

  if (rental.paymentStatus === "refunded") {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">Invoice unavailable</h1>
        <p className="max-w-md text-sm text-muted-foreground">This rental payment was refunded, so there is no payable invoice or payment receipt.</p>
        <Button asChild variant="outline"><Link href={backHref}>Go back</Link></Button>
      </main>
    )
  }

  const paid = rental.paymentStatus === "paid"
  const invoiceNumber = `INV-${rental.id.slice(0, 8).toUpperCase()}`
  const duration = Number(rental.days) || 0
  const dailyRate = Number(rental.pricePerDay) || (duration ? Number(rental.totalCost || 0) / duration : 0)
  const invoiceDate = rental.paidAt || rental.createdAt
  const paymentMethod = rental.paymentMethod || "Not selected"
  const paymentNumber = rental.paymentNumber || "Not provided"
  const paymentProvider = getPaymentProvider({
    logo: rental.paymentLogo,
    providerLabel: rental.paymentProvider,
    name: rental.paymentProvider || rental.paymentMethod,
  })

  return (
    <main className={`min-h-screen px-4 py-8 text-[#171717] print:min-h-0 print:bg-white print:p-0 ${paid ? "bg-[#f0f5eb]" : "bg-[#f2f4f8]"}`}>
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 14mm;
          }
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            background: #ffffff !important;
          }
        }
      `}</style>
      <div className="mx-auto mb-5 flex w-full max-w-[735px] items-center justify-between print:hidden">
        <Button asChild variant="ghost" size="sm"><Link href={backHref}><ArrowLeft className="size-4" /> Back</Link></Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="size-4" /> Print {paid ? "receipt" : "invoice"}</Button>
      </div>

      <article aria-label={paid ? "Paid rental invoice and receipt" : "Rental invoice"} className="mx-auto min-h-[967px] w-full max-w-[735px] bg-white px-4 pb-[74px] pt-8 font-['Courier_New',Courier,monospace] shadow-xs sm:px-[72px] sm:pt-[56px] print:min-h-0 print:max-w-none print:px-0 print:pb-0 print:pt-0 print:shadow-none">
        <header className="flex items-start justify-between">
          <div aria-label="Magari Network" className="flex h-12 w-12 items-center justify-center bg-[#141414] font-sans text-[16px] font-bold text-white">M.</div>
          <div className="text-right text-[14px] leading-[21px]">
            <p className="mb-[16px] tracking-[2px] text-[#222]">MAGARI NETWORK</p>
            <p className="text-[#888]">CAR RENTAL SERVICE</p>
          </div>
        </header>

        <section aria-label="Invoice information" className="mt-[44px] flex justify-between gap-4">
          <div className="pt-[3px]">
            <h2 className="text-[16px] font-normal leading-[22px]">RECIPIENT</h2>
            <address className="mt-[17px] text-[14px] not-italic leading-[21px] text-[#888]">
              <p>{rental.userName || authUser.displayName || "Customer"}</p>
              {rental.userEmail && <p>{rental.userEmail}</p>}
              {rental.phoneNumber && <p>{rental.phoneNumber}</p>}
            </address>
          </div>
          <div className="text-right">
            <h1 className="text-[30px] font-bold leading-[36px]">{paid ? "RECEIPT" : "INVOICE"}</h1>
            <h2 className="mt-[13px] text-[16px] font-normal leading-[22px]">INVOICE NUMBER</h2>
            <p className="text-[14px] leading-[21px] text-[#888]">{invoiceNumber}</p>
            <p className={`mt-2 text-[14px] font-bold tracking-[1px] ${paid ? "text-[#55713e]" : "text-amber-700"}`}>{paid ? "PAID" : "PAYMENT DUE"}</p>
          </div>
        </section>

        <section aria-label="Invoice charges" className="mt-[48px] break-inside-avoid">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[132px_1fr] sm:gap-[24px] print:grid-cols-[132px_1fr] print:gap-[24px]">
            <div>
              <h2 className="text-[16px] font-normal leading-[22px]">INVOICE DATE</h2>
              <p className="mt-[17px] text-[14px] leading-[21px] text-[#888]">{formatInvoiceDate(invoiceDate)}</p>
            </div>
            <div className="min-w-0">
              <table className="w-full table-fixed border-collapse text-[14px]">
                <colgroup>
                  <col className="w-[40%]" />
                  <col className="w-[22%]" />
                  <col className="w-[12%]" />
                  <col className="w-[26%]" />
                </colgroup>
                <thead>
                  <tr className="text-[16px] leading-[22px]">
                    <th className="pb-[17px] text-left font-normal">RENTAL</th>
                    <th className="pb-[17px] text-center font-normal">RATE</th>
                    <th className="pb-[17px] text-center font-normal">DAYS</th>
                    <th className="pb-[17px] text-right font-normal">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className="text-[#888]">
                  <tr className="h-[42px] align-top leading-[21px]">
                    <td className="pr-1">{rental.carBrand || "Rental vehicle"}</td>
                    <td className="whitespace-nowrap text-center">{formatTSh(dailyRate)}</td>
                    <td className="text-center">{duration}</td>
                    <td className="whitespace-nowrap text-right">{formatTSh(rental.totalCost)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-[10px] border-t border-[#e6e6e6] pt-[27px]">
                <dl className="ml-auto w-[250px] text-[14px] leading-[25px]">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd className="text-[#888]">{formatTSh(rental.totalCost)}</dd></div>
                  <div className="mt-[14px] flex justify-between text-[16px]"><dt className="font-bold">{paid ? "TOTAL PAID" : "TOTAL DUE"}</dt><dd className="font-bold">{formatTSh(rental.totalCost)}</dd></div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Payment method" className="mt-[32px]">
          <h2 className="text-[16px] font-normal leading-[22px]">PAYMENT METHOD</h2>
          <div className="mt-[12px] flex items-center gap-3">
            {paymentProvider?.logo && (
              <img
                src={paymentProvider.logo}
                alt={paymentProvider.label || paymentMethod}
                className="h-7 w-11 shrink-0 border border-[#e6e6e6] bg-white object-contain p-0.5"
              />
            )}
            <p className="text-[14px] leading-[21px] text-[#888]">{paymentMethod}</p>
          </div>
          <h2 className="mt-4 text-[16px] font-normal leading-[22px]">PAYMENT NUMBER</h2>
          <p className="mt-[12px] text-[14px] leading-[21px] text-[#888]">{paymentNumber}</p>
        </section>

        <section aria-label="Payment notes" className="mt-[51px]">
          <h2 className="text-[16px] font-normal leading-[22px]">NOTES</h2>
          <div className="mt-[16px] text-[14px] leading-[21px] text-[#888]">
            <p>{paid ? "Paid in full for this rental." : "Payment is due for this rental."}</p>
            <p className="mt-[8px]">Rental period: {rental.startDate || "—"} to {rental.endDate || "—"}.</p>
          </div>
        </section>

        <footer className="mt-[35px] border-t border-[#e6e6e6] pt-[17px] text-[14px] leading-[21px] text-[#888]">
          Magari Network <span className="px-[5px]">·</span> {paid ? "Rental payment receipt" : "Rental invoice"}
        </footer>
      </article>
    </main>
  )
}
