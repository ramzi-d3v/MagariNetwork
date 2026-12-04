"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { format } from "date-fns"
import { serverTimestamp } from "firebase/firestore"
import { CalendarDays, CarFront, CheckCircle2, CircleDollarSign, ExternalLink, FileText, Loader2, Mail, Receipt, ScanEye } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { getAllDocuments, updateDocument } from "@/firebase/databaseOperations"
import { getCarSlug } from "@/lib/car-pricing"
import { sendEmailNotification } from "@/lib/email/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import AdminStatCard from "@/components/AdminStatCard"
import RentalDuration from "@/components/RentalDuration"
import { formatTSh } from "@/lib/currency"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import DateRangePicker from "@/components/DateRangePicker"

function getTimingStatus(endDate, rentalStatus) {
  if (!endDate || ["completed", "cancelled"].includes(rentalStatus)) return null
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (!Number.isFinite(end)) return null

  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((end - today) / 86400000)

  if (diffDays < 0) {
    const overdue = Math.abs(diffDays)
    return {
      kind: "overdue",
      days: overdue,
      label: `Expired · ${overdue}d ago`,
      className: "border-rose-200/70 bg-rose-50/70 text-rose-700/90 font-medium",
    }
  }
  if (diffDays === 0) {
    return {
      kind: "ending_soon",
      days: 0,
      label: "Expires today",
      className: "border-amber-200 bg-amber-100 text-amber-800",
    }
  }
  if (diffDays <= 2) {
    return {
      kind: "ending_soon",
      days: diffDays,
      label: `Ends in ${diffDays}d`,
      className: "border-amber-200 bg-amber-100 text-amber-800",
    }
  }
  return {
    kind: "active",
    days: diffDays,
    label: `${diffDays}d left`,
    className: "border-[#d3e2c7] bg-[#e8f1e2] text-[#55713e]",
  }
}

export default function AdminBookingsPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateRange, setDateRange] = useState(undefined)

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || !isAdmin())) router.push("/")
  }, [authUser, isFetchingAuthUser, isAdmin, router])

  const fetchBookings = async () => {
    setLoading(true)
    const data = await getAllDocuments("bookings")
    setRentals(data)
    setLoading(false)
  }

  useEffect(() => { if (authUser && isAdmin()) fetchBookings() }, [authUser])

  const [sendingReminders, setSendingReminders] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [remindingId, setRemindingId] = useState(null)

  const handleUpdate = async (id, field, value) => {
    const rental = rentals.find((item) => item.id === id)
    if (rental && ["completed", "cancelled"].includes(rental.status)) {
      toast.info("Returned or cancelled rentals are locked and cannot be edited.")
      return
    }
    setUpdatingId(id)
    try {
      const update = field === "paymentStatus" && value === "paid"
        ? { [field]: value, paidAt: serverTimestamp() }
        : field === "status" && value === "completed"
          ? { [field]: value, returnedAt: serverTimestamp() }
          : { [field]: value }
      await updateDocument("bookings", id, update)
      if (field === "status") {
        await updateDocument("carReservations", id, { status: value })
      }
      let emailResult = null
      if (rental) {
        if (field === "paymentStatus" && value === "paid") {
          emailResult = await sendEmailNotification({
            type: "payment_paid",
            rental: { ...rental, paymentStatus: "paid" },
          })
        } else if (field === "paymentStatus" && value === "refunded") {
          emailResult = await sendEmailNotification({
            type: "booking_status",
            rental,
            status: "refunded",
          })
        } else if (field === "status") {
          emailResult = await sendEmailNotification({
            type: "booking_status",
            rental,
            status: value,
          })
        }
      }
      if (emailResult && !emailResult.ok) {
        toast.warning(
          field === "status" && value === "completed"
            ? `Marked as returned, but email failed: ${emailResult.error}`
            : `Updated, but email failed: ${emailResult.error}`,
        )
      } else {
        toast.success(
          field === "status" && value === "completed"
            ? "Marked as returned — car is available to rent again!"
            : "Updated!",
        )
      }
      fetchBookings()
    } catch (error) {
      console.error("[AdminBookings] Update failed:", error)
      toast.error("Could not update booking.")
    } finally {
      setUpdatingId(null)
    }
  }

  const sendReminderForRental = async (rental) => {
    const timing = rental.endDate ? getTimingStatus(rental.endDate, rental.status) : null
    if (!timing || (timing.kind !== "overdue" && timing.kind !== "ending_soon")) return
    setRemindingId(rental.id)
    try {
      const result = await sendEmailNotification({
        type: "rental_reminder",
        rental,
        kind: timing.kind,
        days: timing.days,
      })
      if (result?.ok) {
        toast.success(`Reminder sent to ${rental.userEmail || "customer"}`)
      } else {
        toast.error(result?.error || "Could not send reminder email")
      }
    } finally {
      setRemindingId(null)
    }
  }

  const dueReminderRentals = rentals.filter((rental) => {
    const timing = rental.endDate ? getTimingStatus(rental.endDate, rental.status) : null
    return Boolean(timing && (timing.kind === "overdue" || timing.kind === "ending_soon") && rental.userEmail)
  })

  const sendAllDueReminders = async () => {
    if (!dueReminderRentals.length) {
      toast.info("No ending-soon or overdue rentals to remind.")
      return
    }
    setSendingReminders(true)
    let sent = 0
    for (const rental of dueReminderRentals) {
      const timing = getTimingStatus(rental.endDate, rental.status)
      const result = await sendEmailNotification({
        type: "rental_reminder",
        rental,
        kind: timing.kind,
        days: timing.days,
      })
      if (result?.ok) sent += 1
    }
    setSendingReminders(false)
    if (sent > 0) {
      toast.success(`Sent ${sent} rental reminder email${sent === 1 ? "" : "s"}`)
    } else {
      toast.error("Could not send rental reminder emails")
    }
  }

  const dateFrom = dateRange?.from ? format(dateRange.from, "yyyy-MM-dd") : ""
  const dateTo = dateRange?.to ? format(dateRange.to, "yyyy-MM-dd") : ""
  const filtered = rentals.filter(b => {
    const matchSearch = !search ||
      b.userName?.toLowerCase().includes(search.toLowerCase()) ||
      b.carBrand?.toLowerCase().includes(search.toLowerCase()) ||
      b.userEmail?.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === "all" || b.status === statusFilter || b.paymentStatus === statusFilter
    const bookingStart = b.startDate || ""
    const bookingEnd = b.endDate || bookingStart
    const matchDateRange = (!dateFrom || bookingEnd >= dateFrom) && (!dateTo || bookingStart <= dateTo)
    return matchSearch && matchStatus && matchDateRange
  })

  if (isFetchingAuthUser || loading) {
    return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800" /></div>
  }

  const pendingCount = rentals.filter((b) => b.status === "pending").length
  const activeCount = rentals.filter((b) => b.status === "active").length
  const completedCount = rentals.filter((b) => b.status === "completed").length
  const unpaidCount = rentals.filter((b) => b.paymentStatus !== "paid").length
  const paidRevenue = rentals
    .filter((b) => b.paymentStatus === "paid")
    .reduce((sum, b) => sum + Number(b.totalCost || 0), 0)
  const bookingStats = [
    { label: "Total rentals", value: rentals.length, detail: `${pendingCount} pending approval`, icon: CalendarDays },
    { label: "Active rentals", value: activeCount, detail: "Currently on the road", icon: CarFront },
    { label: "Completed", value: completedCount, detail: "Returned & finished", icon: CheckCircle2 },
    { label: "Paid revenue", value: formatTSh(paidRevenue), detail: `${unpaidCount} unpaid rentals`, icon: CircleDollarSign },
  ]

  return (
    <div className="admin-bookings-page min-h-full overflow-x-hidden bg-[#f8faf7] p-4 md:p-8">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Rental Management</h1>
            <p className="text-muted-foreground">{rentals.length} total rentals</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={sendingReminders || dueReminderRentals.length === 0}
              onClick={sendAllDueReminders}
            >
              <Mail className="mr-1.5 size-4" />
              {sendingReminders
                ? "Sending reminders..."
                : `Send due reminders (${dueReminderRentals.length})`}
            </Button>
            <Button variant="outline" onClick={() => router.push("/admin")}>← Dashboard</Button>
          </div>
        </div>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {bookingStats.map((stat) => (
            <AdminStatCard key={stat.label} {...stat} />
          ))}
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Input placeholder="Search by client, car…" value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Filter status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
            </SelectContent>
          </Select>
          <DateRangePicker value={dateRange} onChange={setDateRange} className="sm:min-w-[280px]" />
        </div>

        <div className="flex gap-2 flex-wrap">
          {["pending", "active", "completed", "cancelled"].map(s => (
            <Badge key={s} variant="outline" className="capitalize cursor-pointer" onClick={() => setStatusFilter(s)}>
            {s}: {rentals.filter(b => b.status === s).length}
            </Badge>
          ))}
          <Badge variant="outline" className="cursor-pointer" onClick={() => setStatusFilter("unpaid")}>
            Unpaid: {rentals.filter(b => b.paymentStatus !== "paid").length}
          </Badge>
        </div>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">No rentals found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] table-fixed border-y text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-[17%] px-3 py-2.5 font-medium">Rental</th>
                  <th className="w-[16%] px-3 py-2.5 font-medium">Client</th>
                  <th className="w-[17%] px-3 py-2.5 font-medium">Rental period</th>
                  <th className="w-[14%] px-3 py-2.5 font-medium">Rental progress</th>
                  <th className="w-[11%] px-3 py-2.5 font-medium">Total</th>
                  <th className="w-[10%] px-3 py-2.5 font-medium">Payment</th>
                  <th className="w-[15%] px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y bg-background">
                {filtered.map((rental) => {
                  const isLocked = ["completed", "cancelled"].includes(rental.status)
                  const isReturned = rental.status === "completed"
                  const timing = rental.endDate ? getTimingStatus(rental.endDate, rental.status) : null
                  const carHref = rental.carId
                    ? `/cars/${getCarSlug({ id: rental.carId, brand: rental.carBrand, model: rental.carModel })}?bookingId=${encodeURIComponent(rental.id)}&preview=1`
                    : ""
                  return (
                    <tr
                      key={rental.id}
                      className={`align-top transition-colors ${isLocked ? "bg-muted/20 opacity-85" : "hover:bg-muted/30"}`}
                    >
                      <td className="px-3 py-2.5">
                        {carHref ? (
                          <Link href={carHref} className="group flex items-center gap-2 hover:text-[#55713e]">
                            {rental.carImage && <img src={rental.carImage} alt={rental.carBrand} className="size-8 shrink-0 rounded object-cover" onError={(event) => { event.currentTarget.style.display = "none" }} />}
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 truncate font-medium">
                                <span className="truncate">{rental.carBrand || "Rental"}</span>
                                <ExternalLink className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" />
                              </p>
                              {rental.notes && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{rental.notes}</p>}
                            </div>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2">
                            {rental.carImage && <img src={rental.carImage} alt={rental.carBrand} className="size-8 shrink-0 rounded object-cover" onError={(event) => { event.currentTarget.style.display = "none" }} />}
                            <div className="min-w-0">
                              <p className="truncate font-medium">{rental.carBrand || "Rental"}</p>
                              {rental.notes && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{rental.notes}</p>}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="truncate font-medium">{rental.userName || "Guest"}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{rental.userEmail || "—"}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p>{rental.startDate || "—"} — {rental.endDate || "—"}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {rental.days && <span className="text-[11px] text-muted-foreground">{rental.days} days</span>}
                          {isReturned && (
                            <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-700">
                              Returned
                            </Badge>
                          )}
                          {timing && <Badge variant="outline" className={timing.className}>{timing.label}</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5"><RentalDuration rental={rental} /></td>
                      <td className="px-3 py-2.5 font-medium">{formatTSh(rental.totalCost)}</td>
                      <td className="px-3 py-2.5">
                        <Select
                          disabled={updatingId === rental.id || isLocked}
                          value={rental.paymentStatus || "unpaid"}
                          onValueChange={(value) => handleUpdate(rental.id, "paymentStatus", value)}
                        >
                          <SelectTrigger className="h-7 w-full capitalize text-[11px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unpaid">Unpaid</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="refunded">Refunded</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex flex-nowrap items-center justify-end gap-1.5">
                          {!["completed", "cancelled"].includes(rental.status) && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  disabled={updatingId === rental.id}
                                  className="size-7 shrink-0 border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
                                  aria-label="Mark as returned"
                                  onClick={() => handleUpdate(rental.id, "status", "completed")}
                                >
                                  {updatingId === rental.id ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Mark as returned</TooltipContent>
                            </Tooltip>
                          )}
                          {carHref && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button asChild size="icon" variant="ghost" className="size-7 shrink-0" aria-label="View car detail">
                                  <Link href={carHref}>
                                    <ScanEye className="size-3.5" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>View car & rental details</TooltipContent>
                            </Tooltip>
                          )}
                          {(timing?.kind === "overdue" || timing?.kind === "ending_soon") && rental.userEmail && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  disabled={remindingId === rental.id}
                                  className={
                                    timing.kind === "overdue"
                                      ? "size-7 shrink-0 border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800"
                                      : "size-7 shrink-0 border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900"
                                  }
                                  aria-label="Send rental reminder email"
                                  onClick={() => sendReminderForRental(rental)}
                                >
                                  {remindingId === rental.id ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {timing.kind === "overdue" ? "Send overdue notice" : "Send ending-soon reminder"}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {rental.paymentStatus === "refunded" ? (
                            <span className="px-2 text-[10px] text-muted-foreground">—</span>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button asChild size="icon" variant="ghost" className="size-7 shrink-0" aria-label={rental.paymentStatus === "paid" ? "View receipt" : "View invoice"}>
                                  <Link href={`/invoices/${rental.id}`}>
                                    {rental.paymentStatus === "paid" ? <Receipt className="size-3.5" /> : <FileText className="size-3.5" />}
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>{rental.paymentStatus === "paid" ? "View receipt" : "View invoice"}</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
