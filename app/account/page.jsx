"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Camera, FileText, Loader2, Receipt } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { getMultipleDocsByFieldNames, getSingleDocument, updateDocument } from "@/firebase/databaseOperations"
import { uploadImageToCloudinary } from "@/lib/cloudinary-upload"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import RentalDuration from "@/components/RentalDuration"
import { formatTSh } from "@/lib/currency"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

function getRentalStatus(rental) {
  if (rental.status === "cancelled") return { label: "Cancelled", variant: "destructive" }
  if (rental.status === "completed") return { label: "Completed", variant: "secondary" }
  if (rental.status !== "active") return { label: "Pending", variant: "outline" }

  const end = rental.endDate ? new Date(`${rental.endDate}T23:59:59`) : null
  if (!end || Number.isNaN(end.getTime())) return { label: "Active", variant: "default" }
  const daysLeft = Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (daysLeft < 0) return { label: "Expired", variant: "destructive" }
  if (daysLeft <= 2) return { label: "Ending soon", variant: "outline" }
  return { label: "Active", variant: "default" }
}

function getCreatedAtTime(value) {
  const date = value?.toDate ? value.toDate() : new Date(value || 0)
  const time = date.getTime()
  return Number.isNaN(time) ? 0 : time
}

export default function AccountPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin, logout } = useAuth()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [requestedUserId, setRequestedUserId] = useState("")
  const [searchParamsReady, setSearchParamsReady] = useState(false)
  const [viewedUser, setViewedUser] = useState(null)
  const [viewedUserId, setViewedUserId] = useState("")
  const [viewedUserLoading, setViewedUserLoading] = useState(false)
  const [profileError, setProfileError] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const canViewClientAccounts = Boolean(authUser && isAdmin())
  const viewingOtherAccount = Boolean(
    searchParamsReady &&
    requestedUserId &&
    requestedUserId !== authUser?.uid &&
    canViewClientAccounts
  )
  const rentalUserId = viewingOtherAccount ? requestedUserId : authUser?.uid
  const profileUser = viewingOtherAccount ? viewedUser : authUser

  useEffect(() => {
    const userId = new URLSearchParams(window.location.search).get("userId")
    setRequestedUserId(userId || "")
    setSearchParamsReady(true)
  }, [])

  useEffect(() => {
    if (!isFetchingAuthUser && !authUser) router.push("/login")
  }, [authUser, isFetchingAuthUser, router])

  useEffect(() => {
    if (!searchParamsReady || isFetchingAuthUser || !authUser || !requestedUserId) return
    if (requestedUserId !== authUser.uid && !isAdmin()) {
      setRequestedUserId("")
      router.replace("/account")
    }
  }, [authUser, isAdmin, isFetchingAuthUser, requestedUserId, router, searchParamsReady])

  useEffect(() => {
    if (!viewingOtherAccount) {
      setViewedUser(null)
      setViewedUserId("")
      setViewedUserLoading(false)
      setProfileError(false)
      return
    }

    let active = true
    setViewedUserLoading(true)
    setProfileError(false)
    getSingleDocument("users", requestedUserId).then((user) => {
      if (!active) return
      setViewedUser(user)
      setViewedUserId(user ? requestedUserId : "")
      setProfileError(!user)
      setViewedUserLoading(false)
    })
    return () => { active = false }
  }, [requestedUserId, viewingOtherAccount])

  useEffect(() => {
    if (!searchParamsReady || !rentalUserId) return
    let active = true
    setLoading(true)
    setLoadError(false)
    setRentals([])
    getMultipleDocsByFieldNames("bookings", [{ fieldName: "userId", value: rentalUserId }])
      .then((userRentals) => {
        if (!active) return
        setRentals(userRentals.sort((a, b) => getCreatedAtTime(b.createdAt) - getCreatedAtTime(a.createdAt)))
        setLoading(false)
      })
      .catch((error) => {
        if (!active) return
        console.error("loadRentals error:", error)
        setLoadError(true)
        setLoading(false)
      })
    return () => { active = false }
  }, [rentalUserId, searchParamsReady])

  if (
    isFetchingAuthUser ||
    !authUser ||
    !searchParamsReady ||
    (viewingOtherAccount && !profileError && (viewedUserLoading || !viewedUser || viewedUserId !== requestedUserId))
  ) {
    return <div className="flex min-h-screen items-center justify-center"><div className="size-10 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  if (viewingOtherAccount && (profileError || !profileUser)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="space-y-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">Unable to load this client account.</p>
            <Button variant="outline" onClick={() => router.push("/admin/clients")}>Back to clients</Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  const activeRentals = rentals.filter((rental) => !["completed", "cancelled"].includes(rental.status))
  const rentalHistory = rentals.filter((rental) => ["completed", "cancelled"].includes(rental.status))

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || !authUser?.uid || viewingOtherAccount) return

    setUploadingAvatar(true)
    try {
      const result = await uploadImageToCloudinary(file, { folder: "magari-avatars" })
      const updateResult = await updateDocument("users", authUser.uid, { profilePicture: result.secure_url })
      if (!updateResult.success) {
        throw updateResult.error || new Error("Could not save profile photo.")
      }
      toast.success("Profile photo updated")
    } catch (uploadError) {
      console.error("[Account] Profile photo upload failed:", uploadError)
      toast.error(uploadError.message || "Could not upload profile photo.")
    } finally {
      setUploadingAvatar(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-gray-200">
                  {profileUser.profilePicture
                    ? <img src={profileUser.profilePicture} alt="Avatar" className="size-full object-cover" />
                    : <span className="text-2xl font-bold text-gray-500">{profileUser.displayName?.[0]?.toUpperCase() || "?"}</span>}
                </div>
                {!viewingOtherAccount && (
                  <label
                    htmlFor="account-avatar-upload"
                    aria-label="Upload profile photo"
                    aria-disabled={uploadingAvatar}
                    className={`absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition-colors ${
                      uploadingAvatar ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-gray-100"
                    }`}
                  >
                    {uploadingAvatar ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
                    <input
                      id="account-avatar-upload"
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingAvatar}
                      onChange={handleAvatarUpload}
                    />
                  </label>
                )}
              </div>
              <div>
                <CardTitle>{profileUser.displayName || (viewingOtherAccount ? "Client account" : "My account")}</CardTitle>
                <CardDescription>{profileUser.email}</CardDescription>
                <Badge variant="outline" className="mt-1 capitalize">{profileUser.role || (profileUser.isAdmin ? "admin" : "customer")}</Badge>
              </div>
            </div>
            <div className="flex gap-2">
              {viewingOtherAccount ? (
                <Button variant="outline" size="sm" onClick={() => router.push("/admin/clients")}>Back to clients</Button>
              ) : (
                <>
                  {canViewClientAccounts && <Button variant="outline" size="sm" onClick={() => router.push("/admin")}>Admin Dashboard</Button>}
                  <Button variant="ghost" size="sm" onClick={() => { logout(); router.push("/") }}>Sign Out</Button>
                </>
              )}
            </div>
          </CardHeader>
        </Card>

        <section aria-label="Your rentals">
          <Tabs defaultValue="active">
            <TabsList className="w-full">
              <TabsTrigger value="active" className="flex-1">Active rentals ({activeRentals.length})</TabsTrigger>
              <TabsTrigger value="history" className="flex-1">Rental history ({rentalHistory.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="active" className="mt-4">
              <RentalsTable
                rentals={activeRentals}
                loading={loading}
                error={loadError}
                emptyMessage="No active rentals yet."
              />
            </TabsContent>
            <TabsContent value="history" className="mt-4">
              <RentalsTable
                rentals={rentalHistory}
                loading={loading}
                error={loadError}
                emptyMessage="Your rental history is empty."
              />
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </main>
  )
}

function RentalsTable({ rentals, loading, error, emptyMessage }) {
  if (loading) {
    return <div className="flex justify-center py-10"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }
  if (error) {
    return <p role="alert" className="rounded-lg border bg-white py-8 text-center text-sm text-muted-foreground">Unable to load your rentals. Please try again later.</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Rental</th>
            <th className="px-4 py-3 font-medium">Rental period</th>
            <th className="px-4 py-3 font-medium">Progress</th>
            <th className="px-4 py-3 font-medium">Total</th>
            <th className="px-4 py-3 font-medium">Rental status</th>
            <th className="px-4 py-3 font-medium">Payment</th>
            <th className="px-4 py-3 text-right font-medium">Receipt</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rentals.length === 0 ? (
            <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">{emptyMessage}</td></tr>
          ) : rentals.map((rental) => {
            const status = getRentalStatus(rental)
            return (
              <tr key={rental.id} className="align-top transition-colors hover:bg-muted/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {rental.carImage && <img src={rental.carImage} alt={rental.carBrand || "Rental car"} className="size-12 shrink-0 rounded object-cover" />}
                    <span className="font-medium">{rental.carBrand || "Rental car"}</span>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <p>{rental.startDate || "—"} → {rental.endDate || "—"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{rental.days || 0} day{Number(rental.days) === 1 ? "" : "s"}</p>
                </td>
                <td className="px-4 py-3"><RentalDuration rental={rental} /></td>
                <td className="px-4 py-3 whitespace-nowrap font-semibold">{formatTSh(rental.totalCost)}</td>
                <td className="px-4 py-3"><Badge variant={status.variant}>{status.label}</Badge></td>
                <td className="px-4 py-3"><Badge variant={rental.paymentStatus === "paid" ? "default" : "outline"} className="capitalize">{rental.paymentStatus || "unpaid"}</Badge></td>
                <td className="px-4 py-3 text-right">
                  {rental.paymentStatus === "refunded"
                    ? <span className="text-xs text-muted-foreground">Refunded</span>
                    : (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            asChild
                            size="icon"
                            variant="ghost"
                            aria-label={rental.paymentStatus === "paid" ? "View receipt" : "View invoice"}
                          >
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
  )
}
