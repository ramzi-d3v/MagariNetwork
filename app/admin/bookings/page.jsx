"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { format } from "date-fns"
import { serverTimestamp } from "firebase/firestore"
import { CalendarDays, CarFront, CheckCircle2, CircleDollarSign, FileText, Receipt } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { getAllDocuments, updateDocument } from "@/firebase/databaseOperations"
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

function getTimingStatus(endDate) {
  const now = new Date()
  const end = new Date(endDate)
  const daysLeft = Math.ceil((end - now) / (1000 * 60 * 60 * 24))
  if (daysLeft < 0) return { label: "Expired", color: "destructive" }
  if (daysLeft <= 2) return { label: `Ends in ${daysLeft}d`, color: "outline" }
  if (daysLeft <= 7) return { label: `${daysLeft}d left`, color: "secondary" }
  return { label: `${daysLeft}d left`, color: "default" }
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

  const handleUpdate = async (id, field, value) => {
    const update = field === "paymentStatus" && value === "paid"
      ? { [field]: value, paidAt: serverTimestamp() }
      : { [field]: value }
    await updateDocument("bookings", id, update)
    if (field === "status") {
      await updateDocument("carReservations", id, { status: value })
    }
    toast.success("Updated!")
    fetchBookings()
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
          <Button variant="outline" onClick={() => router.push("/admin")}>← Dashboard</Button>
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
            <table className="w-full min-w-[980px] table-fixed border-y text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-[20%] px-3 py-2.5 font-medium">Rental</th>
                  <th className="w-[18%] px-3 py-2.5 font-medium">Client</th>
                  <th className="w-[18%] px-3 py-2.5 font-medium">Rental period</th>
                  <th className="w-[16%] px-3 py-2.5 font-medium">Rental progress</th>
                  <th className="w-[12%] px-3 py-2.5 font-medium">Total</th>
                  <th className="w-[9%] px-3 py-2.5 font-medium">Payment</th>
                  <th className="w-[7%] px-3 py-2.5 text-right font-medium">Document</th>
                </tr>
              </thead>
              <tbody className="divide-y bg-background">
                {filtered.map((rental) => {
                  const timing = rental.endDate ? getTimingStatus(rental.endDate) : null
                  return (
                    <tr key={rental.id} className="align-top transition-colors hover:bg-muted/30">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {rental.carImage && <img src={rental.carImage} alt={rental.carBrand} className="size-8 shrink-0 rounded object-cover" onError={(event) => { event.currentTarget.style.display = "none" }} />}
                          <div className="min-w-0">
                            <p className="truncate font-medium">{rental.carBrand || "Rental"}</p>
                            {rental.notes && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{rental.notes}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="truncate font-medium">{rental.userName || "Guest"}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{rental.userEmail || "—"}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p>{rental.startDate || "—"} — {rental.endDate || "—"}</p>
                        <div className="mt-1 flex items-center gap-1.5">
                          {rental.days && <span className="text-[11px] text-muted-foreground">{rental.days} days</span>}
                          {timing && <Badge variant={timing.color}>{timing.label}</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5"><RentalDuration rental={rental} /></td>
                      <td className="px-3 py-2.5 font-medium">{formatTSh(rental.totalCost)}</td>
                      <td className="px-3 py-2.5">
                        <Select value={rental.paymentStatus || "unpaid"} onValueChange={(value) => handleUpdate(rental.id, "paymentStatus", value)}>
                          <SelectTrigger className="h-7 w-full capitalize text-[11px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unpaid">Unpaid</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="refunded">Refunded</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {rental.paymentStatus === "refunded" ? (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button asChild size="icon" variant="ghost" aria-label={rental.paymentStatus === "paid" ? "View receipt" : "View invoice"}>
                                <Link href={`/invoices/${rental.id}`}>
                                  {rental.paymentStatus === "paid" ? <Receipt className="size-4" /> : <FileText className="size-4" />}
                                </Link>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{rental.paymentStatus === "paid" ? "View receipt" : "View invoice"}</TooltipContent>
                          </Tooltip>
                        )}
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
