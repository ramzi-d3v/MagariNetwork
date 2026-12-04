"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/firebase/AuthContext"
import { getAllDocuments, getMultipleDocsByFieldNames } from "@/firebase/databaseOperations"
import { ArrowUpRight, CalendarDays, CarFront, CircleDollarSign, Plus, ShieldCheck, UsersRound } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import AdminStatCard from "@/components/AdminStatCard"
import { formatTSh } from "@/lib/currency"

export default function AdminDashboard() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [stats, setStats] = useState({ cars: 0, rentals: 0, clients: 0, revenue: 0, pendingKyc: 0 })
  const [recentRentals, setRecentRentals] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || !isAdmin())) {
      router.push("/")
    }
  }, [authUser, isFetchingAuthUser, isAdmin, router])

  useEffect(() => {
    if (!authUser || !isAdmin()) return
    const fetchStats = async () => {
      const [cars, bookings, users, verifications] = await Promise.all([
        getAllDocuments("cars"),
        getAllDocuments("bookings"),
        getAllDocuments("users"),
        getAllDocuments("partnerVerifications"),
      ])
      const revenue = bookings.filter((rental) => rental.paymentStatus === "paid")
        .reduce((sum, rental) => sum + Number(rental.totalCost || 0), 0)
      const pendingKyc = verifications.filter((item) => item.status === "submitted").length
      setStats({ cars: cars.length, rentals: bookings.length, clients: users.length, revenue, pendingKyc })
      setRecentRentals(bookings.slice(0, 5))
      setLoading(false)
    }
    fetchStats()
  }, [authUser])

  if (isFetchingAuthUser || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800" />
      </div>
    )
  }

  const overview = [
    { label: "Fleet vehicles", value: stats.cars, detail: "Cars in your workspace", icon: CarFront, href: "/admin/cars" },
    { label: "Rentals", value: stats.rentals, detail: "All rental requests", icon: CalendarDays, href: "/admin/bookings" },
    { label: "Clients", value: stats.clients, detail: "Registered customers", icon: UsersRound, href: "/admin/clients" },
    { label: "Revenue", value: formatTSh(stats.revenue), detail: "Paid rental total", icon: CircleDollarSign, href: "/admin/bookings" },
  ]

  const actions = [
    { href: "/admin/cars", title: "Manage fleet", description: "Add, edit, and publish your car listings.", icon: CarFront },
    { href: "/admin/bookings", title: "Review rentals", description: "Keep upcoming rentals organised.", icon: CalendarDays },
    { href: "/admin/clients", title: "View clients", description: "See customer profiles and activity.", icon: UsersRound },
  ]

  return (
    <div className="min-h-full bg-[#f8faf7] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#71855d]">Workspace overview</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Good to see you</h1>
            <p className="mt-2 text-sm text-muted-foreground">A clear view of your fleet and rental activity.</p>
          </div>
          <Button asChild className="gap-2 bg-[#71855d] hover:bg-[#61744f]"><Link href="/admin/cars"><Plus className="size-4" /> Add car listing</Link></Button>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {overview.map((item) => <AdminStatCard key={item.label} {...item} />)}
        </section>

        {stats.pendingKyc > 0 && (
          <Card className="border-amber-200 bg-amber-50/70 py-0 shadow-none">
            <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {stats.pendingKyc} partner KYC {stats.pendingKyc === 1 ? "submission" : "submissions"} waiting for approval
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Review the submitted ID and live facial capture in Clients & Partners.
                  </p>
                </div>
              </div>
              <Button asChild size="sm" className="shrink-0 bg-[#71855d] hover:bg-[#61744f]">
                <Link href="/admin/clients?tab=kyc">Review KYC</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <Card className="gap-0 border-border/70 py-0 shadow-none">
            <CardHeader className="flex flex-row items-start justify-between border-b py-5">
              <div><CardTitle className="text-base">Recent rentals</CardTitle><CardDescription className="mt-1">Your latest rental activity</CardDescription></div>
              <Button asChild variant="ghost" size="sm" className="gap-1 text-muted-foreground"><Link href="/admin/bookings">View all <ArrowUpRight className="size-3.5" /></Link></Button>
            </CardHeader>
            <CardContent className="p-0">
              {recentRentals.length === 0 ? <div className="px-6 py-12 text-center"><CalendarDays className="mx-auto mb-3 size-7 text-muted-foreground" /><p className="text-sm font-medium">No rentals yet</p><p className="mt-1 text-sm text-muted-foreground">New rental activity will appear here.</p></div> : <div className="divide-y">{recentRentals.map((rental) => <div key={rental.id} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/40 sm:px-6"><div className="min-w-0"><p className="truncate text-sm font-medium">{rental.carBrand || "Rental"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{rental.userName || "Guest"} <span className="mx-1">·</span> {rental.startDate || "Date pending"} — {rental.endDate || "Date pending"}</p></div><div className="flex shrink-0 items-center gap-3"><Badge className={rental.paymentStatus === "paid" ? "bg-[#e8f1e2] text-[#55713e]" : "bg-muted text-muted-foreground"}>{rental.paymentStatus || "unpaid"}</Badge><span className="text-sm font-semibold">{formatTSh(rental.totalCost)}</span></div></div>)}</div>}
            </CardContent>
          </Card>

          <Card className="gap-0 border-[#dfe8d7] bg-[#f1f5ed] py-0 shadow-none"><CardContent className="p-5"><p className="text-xs font-medium uppercase tracking-[0.12em] text-[#71855d]">Fleet management</p><h2 className="mt-3 text-lg font-semibold tracking-tight">Keep your listings fresh.</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Update availability, daily rates, and vehicle details in one place.</p><Button asChild variant="outline" className="mt-5 w-full bg-white"><Link href="/admin/cars">Open fleet <ArrowUpRight className="size-4" /></Link></Button></CardContent></Card>
        </section>

        <section><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Quick access</h2><p className="text-sm text-muted-foreground">Your core workspace tools</p></div><div className="grid gap-3 md:grid-cols-3">{actions.map(({ href, title, description, icon: Icon }) => <Link key={href} href={href} className="group"><Card className="h-full gap-0 border-border/70 py-0 shadow-none transition-all hover:-translate-y-0.5 hover:border-[#b8c9a9] hover:shadow-sm"><CardContent className="p-5"><div className="mb-5 flex items-center justify-between"><span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-[#eef3e9] group-hover:text-[#71855d]"><Icon className="size-4" /></span><ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div><h3 className="font-medium">{title}</h3><p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p></CardContent></Card></Link>)}</div></section>
      </div>
    </div>
  )
}
