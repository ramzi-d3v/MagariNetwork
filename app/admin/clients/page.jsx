"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/firebase/AuthContext"
import { getAllDocuments } from "@/firebase/databaseOperations"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatTSh } from "@/lib/currency"
import { isDateWithinRange } from "@/lib/date-range"
import DateRangePicker from "@/components/DateRangePicker"

export default function AdminClientsPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateRange, setDateRange] = useState(undefined)

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || !isAdmin())) router.push("/")
  }, [authUser, isFetchingAuthUser, isAdmin, router])

  useEffect(() => {
    if (!authUser || !isAdmin()) return
    const fetch = async () => {
      const [users, bookings] = await Promise.all([getAllDocuments("users"), getAllDocuments("bookings")])
      // Enrich users with their booking stats
      const enriched = users.map(u => {
        const userBookings = bookings.filter(b => b.userId === u.uid || b.userId === u.userId)
        const totalSpent = userBookings
          .filter((rental) => rental.paymentStatus === "paid")
          .reduce((sum, rental) => sum + Number(rental.totalCost || 0), 0)
        const rentedCount = userBookings.filter((rental) => ["active", "rented"].includes(rental.status)).length
        const returnedCount = userBookings.filter((rental) => ["completed", "returned"].includes(rental.status)).length
        return { ...u, bookingCount: userBookings.length, totalSpent, rentedCount, returnedCount }
      })
      setClients(enriched)
      setLoading(false)
    }
    fetch()
  }, [authUser])

  const matchingClients = clients.filter((client) => {
    const matchesSearch = !search ||
      client.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      client.email?.toLowerCase().includes(search.toLowerCase()) ||
      client.phoneNumber?.includes(search)
    return matchesSearch && isDateWithinRange(client.createdAt, dateRange)
  })
  const rentedClientCount = matchingClients.filter((client) => client.rentedCount > 0).length
  const returnedClientCount = matchingClients.filter((client) => client.returnedCount > 0).length
  const filtered = matchingClients.filter((client) => {
    const matchesStatus = statusFilter === "all" ||
      (statusFilter === "rented" && client.rentedCount > 0) ||
      (statusFilter === "returned" && client.returnedCount > 0)
    return matchesStatus
  })

  if (isFetchingAuthUser || loading) {
    return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800" /></div>
  }

  return (
    <div className="min-h-full bg-[#f8faf7] p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Clients</h1>
            <p className="text-muted-foreground">{clients.length} registered customers</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/admin")}>← Dashboard</Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input placeholder="Search by name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Filter by rental status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All clients ({matchingClients.length})</SelectItem>
              <SelectItem value="rented">Rented ({rentedClientCount})</SelectItem>
              <SelectItem value="returned">Returned ({returnedClientCount})</SelectItem>
            </SelectContent>
          </Select>
          <DateRangePicker value={dateRange} onChange={setDateRange} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">All clients: {matchingClients.length}</Badge>
          <Badge variant="outline">Rented clients: {rentedClientCount}</Badge>
          <Badge variant="outline">Returned clients: {returnedClientCount}</Badge>
        </div>

        <section>
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">No clients found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] table-fixed border-y text-left text-xs">
                <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="w-[22%] px-3 py-2.5 font-medium">Customer</th>
                    <th className="w-[22%] px-3 py-2.5 font-medium">Contact</th>
                    <th className="w-[10%] px-3 py-2.5 font-medium">Rentals</th>
                    <th className="w-[14%] px-3 py-2.5 font-medium">Total paid</th>
                    <th className="w-[10%] px-3 py-2.5 font-medium">Rented</th>
                    <th className="w-[10%] px-3 py-2.5 font-medium">Returned</th>
                    <th className="w-[12%] px-3 py-2.5 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-background">
                  {filtered.map((client) => {
                    const clientUserId = client.uid || client.userId || client.id
                    return (
                      <tr key={client.id || client.uid} className="align-top transition-colors hover:bg-muted/30">
                        <td className="px-3 py-2.5">
                          <Link href={`/account?userId=${encodeURIComponent(clientUserId)}`} className="flex items-center gap-2 hover:text-[#55713e]">
                            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eef3e9] text-xs font-semibold text-[#71855d]">{client.profilePicture ? <img src={client.profilePicture} alt="" className="size-full object-cover" /> : client.displayName?.[0]?.toUpperCase() || "?"}</span>
                            <span className="min-w-0"><span className="block truncate font-medium">{client.displayName || "Unnamed client"}</span>{client.isAdmin && <span className="text-[11px] text-[#71855d]">Administrator</span>}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5"><p className="truncate">{client.email || "—"}</p>{client.phoneNumber && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{client.phoneNumber}</p>}</td>
                        <td className="px-3 py-2.5 font-medium">{client.bookingCount}</td>
                        <td className="px-3 py-2.5 font-medium">{formatTSh(client.totalSpent)}</td>
                        <td className="px-3 py-2.5">{client.rentedCount}</td>
                        <td className="px-3 py-2.5">{client.returnedCount}</td>
                        <td className="px-3 py-2.5"><Badge className="capitalize bg-muted text-muted-foreground">{client.role || "customer"}</Badge></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
