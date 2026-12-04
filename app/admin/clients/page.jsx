"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { CarFront, CheckCircle2, CircleDollarSign, Loader2, ShieldCheck, UsersRound, X } from "lucide-react"
import { collection, onSnapshot } from "firebase/firestore"
import { auth, db } from "@/firebase/firebaseInit"
import { useAuth } from "@/firebase/AuthContext"
import { getAllDocuments, updateDocument } from "@/firebase/databaseOperations"
import { sendEmailNotification } from "@/lib/email/client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { formatTSh } from "@/lib/currency"
import { isDateWithinRange } from "@/lib/date-range"
import AdminStatCard from "@/components/AdminStatCard"
import DateRangePicker from "@/components/DateRangePicker"

export default function AdminClientsPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [clients, setClients] = useState([])
  const [verifications, setVerifications] = useState([])
  const [activeTab, setActiveTab] = useState("clients")
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [kycFilter, setKycFilter] = useState("all")
  const [dateRange, setDateRange] = useState(undefined)
  const [reviewClient, setReviewClient] = useState(null)
  const [reviewAssets, setReviewAssets] = useState({
    frontUrl: "",
    backUrl: "",
    selfieFrontUrl: "",
    selfieLeftUrl: "",
    selfieRightUrl: "",
    loading: false,
  })
  const [previewImage, setPreviewImage] = useState(null)
  const [reviewNote, setReviewNote] = useState("")
  const [reviewSaving, setReviewSaving] = useState(false)

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || !isAdmin())) router.push("/")
  }, [authUser, isFetchingAuthUser, isAdmin, router])

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab")
    if (requestedTab === "kyc") setActiveTab("kyc")
  }, [])

  useEffect(() => {
    if (!authUser || !isAdmin()) return
    const fetchClients = async () => {
      const [users, bookings] = await Promise.all([
        getAllDocuments("users"),
        getAllDocuments("bookings"),
      ])
      const enriched = users.map(u => {
        const userBookings = bookings.filter(b => b.userId === u.uid || b.userId === u.userId)
        const totalSpent = userBookings
          .filter((rental) => rental.paymentStatus === "paid")
          .reduce((sum, rental) => sum + Number(rental.totalCost || 0), 0)
        const rentedCount = userBookings.filter((rental) => ["active", "rented"].includes(rental.status)).length
        const returnedCount = userBookings.filter((rental) => ["completed", "returned"].includes(rental.status)).length
        return {
          ...u,
          bookingCount: userBookings.length,
          totalSpent,
          rentedCount,
          returnedCount,
        }
      })
      setClients(enriched)
      setLoading(false)
    }
    fetchClients()

    if (!db) return
    return onSnapshot(collection(db, "partnerVerifications"), (snapshot) => {
      setVerifications(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    }, (error) => {
      console.error("[AdminClients] Failed to subscribe to partnerVerifications:", error)
    })
  }, [authUser])

  const verificationByUid = new Map(verifications.map((item) => [item.id || item.ownerId, item]))
  const clientsWithKyc = clients.map((client) => {
    const uid = client.uid || client.userId || client.id
    return { ...client, kycVerification: verificationByUid.get(uid) || null }
  })

  const matchingClients = clientsWithKyc.filter((client) => {
    const matchesSearch = !search ||
      client.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      client.email?.toLowerCase().includes(search.toLowerCase()) ||
      client.phoneNumber?.includes(search)
    return matchesSearch && isDateWithinRange(client.createdAt, dateRange)
  })
  const rentedClientCount = matchingClients.filter((client) => client.rentedCount > 0).length
  const returnedClientCount = matchingClients.filter((client) => client.returnedCount > 0).length
  const pendingKycCount = matchingClients.filter((client) => client.kycVerification?.status === "submitted").length
  const filtered = matchingClients.filter((client) => {
    const matchesStatus = statusFilter === "all" ||
      (statusFilter === "rented" && client.rentedCount > 0) ||
      (statusFilter === "returned" && client.returnedCount > 0) ||
      (statusFilter === "kyc_pending" && client.kycVerification?.status === "submitted")
    return matchesStatus
  })

  const fetchSignedAssetUrl = async (token, asset) => {
    if (!asset?.cloudinaryPublicId) return ""
    const response = await fetch("/api/admin/partner-document-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        publicId: asset.cloudinaryPublicId,
        resourceType: asset.resourceType || "image",
      }),
    })
    if (!response.ok) return ""
    const data = await response.json()
    return data.url || ""
  }

  const openKycReview = async (client) => {
    setReviewClient(client)
    setPreviewImage(null)
    setReviewNote(client.kycVerification?.reviewNote || "")
    setReviewAssets({
      frontUrl: "",
      backUrl: "",
      selfieFrontUrl: "",
      selfieLeftUrl: "",
      selfieRightUrl: "",
      loading: true,
    })

    const docs = client.kycVerification?.documents || {}
    const docEntry = Object.entries(docs).find(([key]) => key !== "_selfie")?.[1]
    const selfieEntry = docs._selfie

    try {
      const token = await auth?.currentUser?.getIdToken()
      if (!token) throw new Error("Missing admin session")
      const [frontUrl, backUrl, selfieFrontUrl, selfieLeftUrl, selfieRightUrl] = await Promise.all([
        fetchSignedAssetUrl(token, docEntry?.front || docEntry),
        fetchSignedAssetUrl(token, docEntry?.back),
        fetchSignedAssetUrl(token, selfieEntry?.front || selfieEntry),
        fetchSignedAssetUrl(token, selfieEntry?.left),
        fetchSignedAssetUrl(token, selfieEntry?.right),
      ])
      setReviewAssets({
        frontUrl,
        backUrl,
        selfieFrontUrl,
        selfieLeftUrl,
        selfieRightUrl,
        loading: false,
      })
    } catch {
      setReviewAssets({
        frontUrl: "",
        backUrl: "",
        selfieFrontUrl: "",
        selfieLeftUrl: "",
        selfieRightUrl: "",
        loading: false,
      })
    }
  }

  const handleKycDecision = async (nextStatus) => {
    if (!reviewClient?.kycVerification) return
    const targetId = reviewClient.kycVerification.id || reviewClient.uid || reviewClient.userId || reviewClient.id
    if (!targetId) return

    setReviewSaving(true)
    const payload = {
      status: nextStatus,
      reviewNote: reviewNote.trim(),
      reviewedAt: new Date().toISOString(),
    }
    const result = await updateDocument("partnerVerifications", targetId, payload)
    setReviewSaving(false)

    if (!result.success) {
      toast.error("Could not update verification status.")
      return
    }

    setClients((prev) =>
      prev.map((item) => {
        const uid = item.uid || item.userId || item.id
        if (uid !== targetId) return item
        return {
          ...item,
          kycVerification: { ...item.kycVerification, ...payload },
        }
      }),
    )
    void sendEmailNotification({
      type: "kyc_reviewed",
      status: nextStatus,
      reviewNote: payload.reviewNote,
      partnerEmail: reviewClient.email || "",
    })
    toast.success(nextStatus === "approved" ? "Partner KYC approved" : "Partner KYC rejected")
    setReviewClient(null)
  }

  const handleRoleChange = async (client, nextRole) => {
    const docId = client.id || client.uid || client.userId
    if (!docId) return
    const result = await updateDocument("users", docId, {
      role: nextRole,
      roles: [nextRole],
      isAdmin: nextRole === "admin",
      isActive: true,
    })
    if (!result.success) {
      toast.error("Could not update user role.")
      return
    }
    setClients((prev) =>
      prev.map((item) =>
        (item.id || item.uid) === docId
          ? { ...item, role: nextRole, roles: [nextRole], isAdmin: nextRole === "admin", isActive: true }
          : item,
      ),
    )
    toast.success(`Role updated to ${nextRole}`)
  }

  if (isFetchingAuthUser || loading) {
    return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800" /></div>
  }

  const totalPaid = clients.reduce((sum, client) => sum + Number(client.totalSpent || 0), 0)
  const totalRentedClients = clients.filter((client) => client.rentedCount > 0).length
  const totalReturnedClients = clients.filter((client) => client.returnedCount > 0).length
  const clientStats = [
    { label: "Total clients", value: clients.length, detail: "Registered customers", icon: UsersRound },
    { label: "Active renters", value: totalRentedClients, detail: "Currently renting a car", icon: CarFront },
    { label: "Returned", value: totalReturnedClients, detail: "Completed past rentals", icon: CheckCircle2 },
    { label: "Total paid", value: formatTSh(totalPaid), detail: "Paid across all clients", icon: CircleDollarSign },
  ]

  const clientByUid = new Map(clientsWithKyc.map((client) => [client.uid || client.userId || client.id, client]))
  const kycSubmissions = verifications.map((verification) => {
    const uid = verification.ownerId || verification.id
    const matchedClient = clientByUid.get(uid)
    const docs = verification.documents || {}
    const docEntry = Object.entries(docs).find(([key]) => key !== "_selfie")?.[1]
    if (matchedClient) return matchedClient
    return {
      id: uid,
      uid,
      displayName: docEntry?.documentHolderName || "Partner",
      email: "",
      phoneNumber: docEntry?.phoneNumber || "",
      kycVerification: verification,
    }
  })
  const filteredKyc = kycSubmissions.filter((client) => {
    const matchesSearch = !search ||
      client.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      client.email?.toLowerCase().includes(search.toLowerCase()) ||
      client.phoneNumber?.includes(search)
    const matchesKyc = kycFilter === "all" || client.kycVerification?.status === kycFilter
    return matchesSearch && matchesKyc
  })

  return (
    <div className="flex min-h-full bg-[#f8faf7]">
      <div className="min-w-0 flex-1 p-4 transition-all duration-300 ease-out md:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Clients & Partners</h1>
            <p className="text-muted-foreground">{clients.length} registered accounts · {pendingKycCount} pending KYC</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/admin")}>← Dashboard</Button>
        </div>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {clientStats.map((stat) => (
            <AdminStatCard key={stat.label} {...stat} />
          ))}
        </section>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid h-10 w-full max-w-md grid-cols-2 rounded-md bg-white">
            <TabsTrigger value="clients">Clients & Partners ({clients.length})</TabsTrigger>
            <TabsTrigger value="kyc">KYC Approvals ({pendingKycCount} pending)</TabsTrigger>
          </TabsList>

          <TabsContent value="clients" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Input placeholder="Search by name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Filter by rental status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All clients ({matchingClients.length})</SelectItem>
                  <SelectItem value="rented">Rented ({rentedClientCount})</SelectItem>
                  <SelectItem value="returned">Returned ({returnedClientCount})</SelectItem>
                  <SelectItem value="kyc_pending">Pending KYC ({pendingKycCount})</SelectItem>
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
                    <th className="w-[20%] px-3 py-2.5 font-medium">Customer</th>
                    <th className="w-[20%] px-3 py-2.5 font-medium">Contact</th>
                    <th className="w-[8%] px-3 py-2.5 font-medium">Rentals</th>
                    <th className="w-[12%] px-3 py-2.5 font-medium">Total paid</th>
                    <th className="w-[8%] px-3 py-2.5 font-medium">Rented</th>
                    <th className="w-[8%] px-3 py-2.5 font-medium">Returned</th>
                    <th className="w-[12%] px-3 py-2.5 font-medium">Partner KYC</th>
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
                        <td className="px-3 py-2.5">
                          {(() => {
                            const isPartner = client.role === "partner" || client.roles?.includes("partner")
                            const kycStatus = client.kycVerification?.status
                            if (!isPartner && !kycStatus) return <span className="text-muted-foreground">—</span>
                            const badgeClass =
                              kycStatus === "approved"
                                ? "bg-[#e8f1e2] text-[#55713e]"
                                : kycStatus === "submitted"
                                  ? "bg-amber-100 text-amber-800"
                                  : kycStatus === "rejected"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-muted text-muted-foreground"
                            const label =
                              kycStatus === "approved"
                                ? "Approved"
                                : kycStatus === "submitted"
                                  ? "Pending"
                                  : kycStatus === "rejected"
                                    ? "Rejected"
                                    : "Not submitted"
                            return (
                              <div className="flex flex-col items-start gap-1">
                                <Badge className={badgeClass}>{label}</Badge>
                                {client.kycVerification && (
                                  <button
                                    type="button"
                                    onClick={() => openKycReview(client)}
                                    className="text-[11px] font-medium text-[#55713e] hover:underline"
                                  >
                                    Review
                                  </button>
                                )}
                              </div>
                            )
                          })()}
                        </td>
                        <td className="px-3 py-2.5">
                          <Select
                            value={client.isAdmin ? "admin" : (client.role || "customer")}
                            onValueChange={(nextRole) => handleRoleChange(client, nextRole)}
                            disabled={clientUserId === authUser?.uid}
                          >
                            <SelectTrigger className="h-7 w-28 text-xs capitalize">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="customer">Customer</SelectItem>
                              <SelectItem value="partner">Partner</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
          </TabsContent>

          <TabsContent value="kyc" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Input placeholder="Search partner name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
              <Select value={kycFilter} onValueChange={setKycFilter}>
                <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Filter by KYC status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All submissions ({kycSubmissions.length})</SelectItem>
                  <SelectItem value="submitted">Pending review ({pendingKycCount})</SelectItem>
                  <SelectItem value="approved">Approved ({kycSubmissions.filter((c) => c.kycVerification?.status === "approved").length})</SelectItem>
                  <SelectItem value="rejected">Rejected ({kycSubmissions.filter((c) => c.kycVerification?.status === "rejected").length})</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {filteredKyc.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">No partner KYC submissions found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] table-fixed border-y text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="w-[22%] px-3 py-2.5 font-medium">Partner</th>
                      <th className="w-[18%] px-3 py-2.5 font-medium">Document</th>
                      <th className="w-[20%] px-3 py-2.5 font-medium">Name on ID</th>
                      <th className="w-[16%] px-3 py-2.5 font-medium">ID number</th>
                      <th className="w-[12%] px-3 py-2.5 font-medium">Status</th>
                      <th className="w-[12%] px-3 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y bg-background">
                    {filteredKyc.map((client) => {
                      const docs = client.kycVerification?.documents || {}
                      const docEntry = Object.entries(docs).find(([key]) => key !== "_selfie")?.[1]
                      const kycStatus = client.kycVerification?.status
                      const badgeClass =
                        kycStatus === "approved"
                          ? "bg-[#e8f1e2] text-[#55713e]"
                          : kycStatus === "submitted"
                            ? "bg-amber-100 text-amber-800"
                            : kycStatus === "rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-muted text-muted-foreground"
                      const statusLabel =
                        kycStatus === "approved"
                          ? "Approved"
                          : kycStatus === "submitted"
                            ? "Pending"
                            : kycStatus === "rejected"
                              ? "Rejected"
                              : "Draft"
                      return (
                        <tr key={client.id || client.uid} className="align-middle transition-colors hover:bg-muted/30">
                          <td className="px-3 py-2.5">
                            <p className="truncate font-medium">{client.displayName || "Partner"}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{client.email || "—"}</p>
                          </td>
                          <td className="px-3 py-2.5">{docEntry?.typeName || "—"}</td>
                          <td className="px-3 py-2.5 truncate">{docEntry?.documentHolderName || "—"}</td>
                          <td className="px-3 py-2.5 font-mono truncate">{docEntry?.documentNumber || "—"}</td>
                          <td className="px-3 py-2.5">
                            <Badge className={badgeClass}>{statusLabel}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-xs" onClick={() => openKycReview(client)}>
                              Review
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {reviewClient && (
        <div
          aria-hidden="true"
          onClick={() => !reviewSaving && setReviewClient(null)}
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity duration-300"
        />
      )}

      <aside
        aria-label="Partner KYC review"
        className={`fixed inset-y-0 right-0 z-50 h-dvh w-full bg-white shadow-2xl transition-transform duration-300 ease-out sm:w-[600px] lg:w-[680px] ${
          reviewClient ? "translate-x-0 border-l" : "pointer-events-none translate-x-full"
        }`}
      >
        {reviewClient?.kycVerification && (() => {
          const docs = reviewClient.kycVerification.documents || {}
          const docEntry = Object.entries(docs).find(([key]) => key !== "_selfie")?.[1]
          const kycStatus = reviewClient.kycVerification.status
          const statusBadgeClass =
            kycStatus === "approved"
              ? "bg-[#e8f1e2] text-[#55713e]"
              : kycStatus === "submitted"
                ? "bg-amber-100 text-amber-800"
                : kycStatus === "rejected"
                  ? "bg-red-100 text-red-700"
                  : "bg-muted text-muted-foreground"

          return (
            <div className="relative flex h-full flex-col">
              {previewImage && (
                <div className="absolute inset-0 z-20 flex flex-col bg-zinc-950/95 p-4 text-white">
                  <div className="flex items-center justify-between gap-3 pb-3">
                    <p className="text-sm font-medium">{previewImage.label}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPreviewImage(null)}
                      className="gap-1.5 text-white hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-4" />
                      Close preview
                    </Button>
                  </div>
                  <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-black/50 p-2">
                    <img
                      src={previewImage.url}
                      alt={previewImage.label}
                      className="max-h-full max-w-full rounded-lg object-contain"
                    />
                  </div>
                </div>
              )}
              <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 shrink-0 text-[#55713e]" />
                    <h2 className="truncate text-sm font-semibold text-foreground">
                      {reviewClient.displayName || docEntry?.documentHolderName || "Partner KYC"}
                    </h2>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {reviewClient.email || docEntry?.phoneNumber || "Verification submission"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={statusBadgeClass}>{kycStatus === "submitted" ? "Pending" : kycStatus}</Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label="Close review panel"
                    onClick={() => setReviewClient(null)}
                    disabled={reviewSaving}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-b pb-4 text-xs">
                  <div>
                    <p className="text-muted-foreground">Document type</p>
                    <p className="mt-0.5 font-medium text-foreground">{docEntry?.typeName || "—"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Name on ID</p>
                    <p className="mt-0.5 font-medium text-foreground">{docEntry?.documentHolderName || "—"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted-foreground">ID number</p>
                    <p className="mt-0.5 font-mono text-sm font-medium tracking-wider text-foreground">
                      {docEntry?.documentNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Phone</p>
                    <p className="mt-0.5 font-medium text-foreground">{docEntry?.phoneNumber || "—"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date of birth</p>
                    <p className="mt-0.5 font-medium text-foreground">{docEntry?.dateOfBirth || "—"}</p>
                  </div>
                </div>

                {reviewAssets.loading ? (
                  <div className="flex h-48 items-center justify-center">
                    <Loader2 className="size-6 animate-spin text-[#71855d]" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">Live facial captures</p>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { label: "Front", url: reviewAssets.selfieFrontUrl },
                          { label: "Left", url: reviewAssets.selfieLeftUrl },
                          { label: "Right", url: reviewAssets.selfieRightUrl },
                        ].map((capture) => (
                          <div key={capture.label} className="space-y-1">
                            <div className="overflow-hidden rounded-lg border bg-zinc-50">
                              {capture.url ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage({ label: `${capture.label} facial capture`, url: capture.url })}
                                  className="block w-full cursor-zoom-in overflow-hidden"
                                >
                                  <img src={capture.url} alt={`${capture.label} capture`} className="aspect-[4/3] w-full object-cover transition-transform duration-200 hover:scale-105" />
                                </button>
                              ) : (
                                <div className="flex aspect-[4/3] items-center justify-center text-[11px] text-muted-foreground">—</div>
                              )}
                            </div>
                            <p className="text-center text-[11px] text-muted-foreground">{capture.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {(() => {
                      const hasBackSide = Boolean(docEntry?.back?.cloudinaryPublicId || reviewAssets.backUrl)
                      return (
                        <div className={`grid gap-3 ${hasBackSide ? "sm:grid-cols-2" : ""}`}>
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground">
                              {hasBackSide ? "Document front" : "Document"}
                            </p>
                            <div className="overflow-hidden rounded-xl border bg-zinc-50">
                              {reviewAssets.frontUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage({ label: hasBackSide ? "Document front" : "Document", url: reviewAssets.frontUrl })}
                                  className="block w-full cursor-zoom-in overflow-hidden"
                                >
                                  <img src={reviewAssets.frontUrl} alt={hasBackSide ? "Document front" : "Document"} className="aspect-[4/3] w-full object-cover transition-transform duration-200 hover:scale-[1.02]" />
                                </button>
                              ) : (
                                <div className="flex aspect-[4/3] items-center justify-center text-xs text-muted-foreground">Unavailable</div>
                              )}
                            </div>
                          </div>

                          {hasBackSide && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-medium text-muted-foreground">Document back</p>
                              <div className="overflow-hidden rounded-xl border bg-zinc-50">
                                {reviewAssets.backUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage({ label: "Document back", url: reviewAssets.backUrl })}
                                    className="block w-full cursor-zoom-in overflow-hidden"
                                  >
                                    <img src={reviewAssets.backUrl} alt="Document back" className="aspect-[4/3] w-full object-cover transition-transform duration-200 hover:scale-[1.02]" />
                                  </button>
                                ) : (
                                  <div className="flex aspect-[4/3] items-center justify-center text-xs text-muted-foreground">Unavailable</div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <Label htmlFor="kyc-review-note" className="text-xs text-muted-foreground">
                    Review note (optional)
                  </Label>
                  <Input
                    id="kyc-review-note"
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="Reason for approval or rejection"
                    disabled={reviewSaving}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t bg-zinc-50/70 px-5 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={reviewSaving}
                  onClick={() => handleKycDecision("rejected")}
                  className="text-destructive hover:text-destructive"
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="bg-[#71855d] hover:bg-[#61744f]"
                  disabled={reviewSaving}
                  onClick={() => handleKycDecision("approved")}
                >
                  {reviewSaving ? "Saving..." : "Approve KYC"}
                </Button>
              </div>
            </div>
          )
        })()}
      </aside>
    </div>
  )
}
