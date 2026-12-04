"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  CarFront,
  CheckCircle2,
  Clock,
  ImagePlus,
  Minus,
  Pencil,
  Plus,
  ScanEye,
  Search,
  Send,
  Trash2,
  XCircle,
} from "lucide-react"
import { collection, doc, onSnapshot, query, where } from "firebase/firestore"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
import { uploadImageToCloudinary } from "@/lib/cloudinary-upload"
import { sendEmailNotification } from "@/lib/email/client"
import { PARTNER_DOCUMENT_VERIFICATION_ENABLED } from "@/lib/feature-flags"
import AdminStatCard from "@/components/AdminStatCard"
import PartnerVerificationGate from "@/components/PartnerVerificationGate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCarImages, getCarPricing, getCarSlug, getPartnerCommissionBreakdown, MAX_CAR_IMAGES, PARTNER_COMMISSION_PERCENT } from "@/lib/car-pricing"
import { formatTSh } from "@/lib/currency"
import CarImageGalleryEditor from "@/components/CarImageGalleryEditor"
import { toast } from "sonner"

const EMPTY_CAR = {
  brand: "",
  model: "",
  categoryId: "",
  categoryName: "",
  year: new Date().getFullYear(),
  pricePerDay: "",
  discountPercent: 0,
  seats: 5,
  status: "available",
  transmission: "automatic",
  fuel: "petrol",
  image: "",
  images: [],
  description: "",
  commissionAccepted: false,
}

function getApprovalMeta(car) {
  if (car.approvalStatus === "approved" || car.isPublished === true) {
    return { label: "Approved & live", className: "bg-[#e8f1e2] text-[#55713e]" }
  }
  if (car.approvalStatus === "draft") {
    return { label: "Draft", className: "bg-slate-100 text-slate-700" }
  }
  if (car.approvalStatus === "rejected") {
    return { label: "Rejected", className: "bg-red-100 text-red-700" }
  }
  return { label: "Pending approval", className: "bg-amber-100 text-amber-800" }
}

export default function PartnerDashboardPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [cars, setCars] = useState([])
  const [categories, setCategories] = useState([])
  const [kycVerification, setKycVerification] = useState(null)
  const [kycPageOpen, setKycPageOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY_CAR)
  const [editId, setEditId] = useState(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteCar, setDeleteCar] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [error, setError] = useState("")

  useEffect(() => {
    if (!authUser || !db) return
    return onSnapshot(
      query(collection(db, "cars"), where("ownerId", "==", authUser.uid)),
      (snapshot) => {
        setCars(snapshot.docs.map((carDoc) => ({ id: carDoc.id, ...carDoc.data() })))
        setLoading(false)
      },
      (snapshotError) => {
        console.error("[PartnerDashboard] Unable to load cars:", snapshotError)
        setError("Could not load your listings.")
        setLoading(false)
      },
    )
  }, [authUser])

  useEffect(() => {
    if (!authUser || !db) return
    return onSnapshot(query(collection(db, "carCategories")), (snapshot) => {
      setCategories(snapshot.docs.map((catDoc) => ({ id: catDoc.id, ...catDoc.data() })))
    })
  }, [authUser])

  useEffect(() => {
    if (searchParams.get("kyc") === "1") {
      setKycPageOpen(true)
    }
  }, [searchParams])

  useEffect(() => {
    if (!authUser || !db) return
    return onSnapshot(doc(db, "partnerVerifications", authUser.uid), (snapshot) => {
      setKycVerification(snapshot.exists() ? snapshot.data() : null)
    })
  }, [authUser])

  const kycRequired = PARTNER_DOCUMENT_VERIFICATION_ENABLED && !isAdmin()
  const kycStatus = kycVerification?.status || "not_submitted"
  const isKycApproved = !kycRequired || kycStatus === "approved"

  const filteredCars = useMemo(() => {
    return cars.filter((car) => {
      const matchesSearch = !search || `${car.brand || ""} ${car.model || ""}`.toLowerCase().includes(search.toLowerCase())
      const status = car.isPublished === true ? "approved" : (car.approvalStatus || "pending")
      const matchesFilter = filter === "all" || status === filter
      return matchesSearch && matchesFilter
    })
  }, [cars, search, filter])

  const approvedCount = cars.filter((car) => car.approvalStatus === "approved" || car.isPublished === true).length
  const draftCount = cars.filter((car) => car.approvalStatus === "draft").length
  const rejectedCount = cars.filter((car) => car.approvalStatus === "rejected").length
  const pendingCount = cars.length - approvedCount - draftCount - rejectedCount

  const stats = [
    { label: "My listings", value: cars.length, detail: "Total submitted vehicles", icon: CarFront },
    { label: "Pending approval", value: pendingCount, detail: "Waiting for admin review", icon: Clock },
    { label: "Approved & live", value: approvedCount, detail: "Visible on website", icon: CheckCircle2 },
    { label: "Rejected", value: rejectedCount, detail: "Requires updates", icon: XCircle },
  ]

  const openForm = (car = null) => {
    setError("")
    setEditId(car?.id || null)
    const images = getCarImages(car)
    setForm(car ? { ...EMPTY_CAR, ...car, images, image: images[0] || "", commissionAccepted: Boolean(car.commissionAccepted) } : { ...EMPTY_CAR })
    setDialogOpen(true)
  }

  const updateCarImages = (nextImages) => {
    const images = getCarImages({ images: nextImages })
    setForm((current) => ({ ...current, images, image: images[0] || "" }))
  }

  const setCarImage = (index, url) => {
    const currentImages = form.images || []
    if (index > currentImages.length || index >= MAX_CAR_IMAGES) {
      setError("Add the previous photo slot first.")
      return false
    }
    if (currentImages.some((image, imageIndex) => imageIndex !== index && image === url)) {
      setError("That image is already in the gallery.")
      return false
    }

    const images = [...currentImages]
    images[index] = url
    const nextImages = getCarImages({ images })
    setForm((current) => ({ ...current, images: nextImages, image: nextImages[0] || "" }))
    setError("")
    return true
  }

  const uploadCarFiles = async (slotIndex, fileList) => {
    const file = Array.from(fileList || [])[0]
    if (!file) return
    if (slotIndex > (form.images?.length || 0) || slotIndex >= MAX_CAR_IMAGES) {
      setError("Add the previous photo slot first.")
      return
    }

    setUploadingImage(true)
    setError("")
    try {
      const result = await uploadImageToCloudinary(file, { folder: "magari-cars" })
      if (setCarImage(slotIndex, result.secure_url)) toast.success("Image uploaded")
    } catch (uploadError) {
      console.error("[PartnerDashboard] Image upload failed:", uploadError)
      setError(uploadError.message || "Image upload failed.")
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const images = getCarImages(form)
    const parsedYear = Number(form.year)
    const maxYear = new Date().getFullYear() + 1

    if (uploadingImage) {
      setError("Please wait for the image upload to finish.")
      return
    }
    if (!form.brand.trim() || !form.model.trim()) {
      setError("Enter both the car make and model.")
      return
    }
    if (!form.categoryId || !categories.some((cat) => cat.id === form.categoryId && cat.isActive !== false)) {
      setError("Select a car category.")
      return
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1980 || parsedYear > maxYear) {
      setError(`Enter a valid year between 1980 and ${maxYear}.`)
      return
    }
    if (Number(form.pricePerDay) <= 0) {
      setError("Enter a valid daily rate.")
      return
    }
    if ((Number(form.seats) || 0) < 1) {
      setError("Enter at least 1 seat.")
      return
    }
    if (images.length === 0) {
      setError("Upload or add at least one car photo.")
      return
    }
    if (!form.description.trim()) {
      setError("Enter a short description of the vehicle.")
      return
    }
    if (!form.commissionAccepted) {
      setError(`Accept the ${PARTNER_COMMISSION_PERCENT}% commission terms before submitting.`)
      return
    }

    setSubmitting(true)
    setError("")
    const selectedCategory = categories.find((cat) => cat.id === form.categoryId)
    const payload = {
      brand: form.brand.trim(),
      model: form.model.trim(),
      categoryId: form.categoryId,
      categoryName: selectedCategory?.name || form.categoryName || "",
      year: Number(form.year) || new Date().getFullYear(),
      pricePerDay: Number(form.pricePerDay),
      discountPercent: Math.min(100, Math.max(0, Number(form.discountPercent) || 0)),
      seats: Math.max(1, Number(form.seats) || 1),
      status: form.status || "available",
      transmission: form.transmission || "automatic",
      fuel: form.fuel || "petrol",
      image: images[0] || "",
      images,
      description: form.description.trim(),
      ownerId: authUser.uid,
      ownerName: authUser.displayName || authUser.email || "Partner",
      ownerEmail: authUser.email || "",
      commissionRate: PARTNER_COMMISSION_PERCENT,
      commissionAccepted: true,
      commissionAcceptedAt: new Date().toISOString(),
      approvalStatus: isKycApproved ? "pending" : "draft",
      isPublished: false,
      rejectionReason: "",
    }

    try {
      const result = editId
        ? await updateDocument("cars", editId, payload)
        : await createDocument(payload, "cars")
      if (!result.success) throw result.error || new Error("Unable to submit car listing.")
      setDialogOpen(false)
      if (isKycApproved) {
        void sendEmailNotification({
          type: "car_submitted",
          carTitle: `${payload.brand} ${payload.model}`.trim(),
          ownerName: payload.ownerName,
        })
        toast.success(editId ? "Car updated and sent for admin approval" : "Car submitted for admin approval")
      } else if (kycStatus === "submitted") {
        toast.success("Car saved as draft while your KYC is under review")
      } else {
        toast.success("Car saved as draft. Complete KYC verification to submit it for approval.")
        setKycPageOpen(true)
      }
    } catch (saveError) {
      console.error("[PartnerDashboard] Save failed:", saveError)
      setError("Could not submit this car listing. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmitDraftProposal = async (car) => {
    if (!car.commissionAccepted) {
      openForm(car)
      setError(`Accept the ${PARTNER_COMMISSION_PERCENT}% commission terms before sending for approval.`)
      return
    }
    if (!isKycApproved) {
      if (kycStatus === "submitted") {
        toast.info("Your KYC is under review. You can send this proposal once approved.")
      } else {
        setKycPageOpen(true)
      }
      return
    }
    const result = await updateDocument("cars", car.id, {
      approvalStatus: "pending",
      isPublished: false,
      rejectionReason: "",
    })
    if (!result.success) {
      toast.error("Could not send car proposal.")
      return
    }
    void sendEmailNotification({
      type: "car_submitted",
      carTitle: `${car.brand || ""} ${car.model || ""}`.trim(),
      ownerName: authUser.displayName || authUser.email || "Partner",
    })
    toast.success("Car proposal sent for admin approval")
  }

  const handleDelete = async () => {
    if (!deleteCar) return
    const result = await deleteDocument("cars", deleteCar.id)
    if (!result.success) {
      toast.error("Could not delete this listing.")
      return
    }
    toast.success("Listing deleted")
    setDeleteCar(null)
  }

  if (isFetchingAuthUser || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" />
      </div>
    )
  }

  if (kycPageOpen) {
    return (
      <PartnerVerificationGate
        uid={authUser.uid}
        onBack={() => {
          setKycPageOpen(false)
          if (searchParams.get("kyc") === "1") router.replace("/partner")
        }}
        onSubmitted={() => {
          setKycPageOpen(false)
          if (searchParams.get("kyc") === "1") router.replace("/partner")
        }}
      />
    )
  }

  return (
    <div className="p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-muted-foreground">Partner / Fleet</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">My car listings</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Submit vehicles for admin approval. Approved cars automatically appear on the website.
            </p>
          </div>
          <Button onClick={() => openForm(null)} className="gap-2 bg-[#71855d] hover:bg-[#61744f]">
            <Plus className="size-4" /> Add car listing
          </Button>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <AdminStatCard key={stat.label} {...stat} />
          ))}
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search my cars"
                placeholder="Search by make or model..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All submissions</SelectItem>
                <SelectItem value="draft">Drafts ({draftCount})</SelectItem>
                <SelectItem value="pending">Pending approval</SelectItem>
                <SelectItem value="approved">Approved & live</SelectItem>
                <SelectItem value="rejected">Rejected history ({rejectedCount})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {error && !dialogOpen && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {filteredCars.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed bg-white py-14 text-center">
              <ImagePlus className="mb-3 size-8 text-muted-foreground" />
              <p className="font-medium">{cars.length ? "No listings match these filters" : "No submitted cars yet"}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {cars.length
                  ? filter === "rejected"
                    ? "No rejected listings in your history."
                    : "Try clearing your search or filter."
                  : "Submit your first car for admin approval."}
              </p>
              {!cars.length && (
                <Button variant="outline" className="mt-4 gap-2" onClick={() => openForm(null)}>
                  <Plus className="size-4" /> Submit your first car
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] table-fixed border-y text-left text-xs">
                <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="w-[26%] px-3 py-2.5 font-medium">Vehicle</th>
                    <th className="w-[24%] px-3 py-2.5 font-medium">Details</th>
                    <th className="w-[16%] px-3 py-2.5 font-medium">Rate</th>
                    <th className="w-[20%] px-3 py-2.5 font-medium">Approval</th>
                    <th className="w-[14%] px-3 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-background">
                  {filteredCars.map((car) => {
                    const approval = getApprovalMeta(car)
                    const isApproved = car.approvalStatus === "approved" || car.isPublished === true
                    return (
                      <tr key={car.id} className="align-top transition-colors hover:bg-muted/30">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            {car.image ? (
                              <img src={car.image} alt={`${car.brand} ${car.model || ""}`} className="size-8 shrink-0 rounded bg-muted object-cover" />
                            ) : (
                              <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                                <CarFront className="size-4" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium">{car.brand} {car.model}</p>
                              {car.categoryName && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{car.categoryName}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {[car.year, car.transmission, car.fuel, car.seats ? `${car.seats} seats` : ""].filter(Boolean).join(" · ") || "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium">
                            {formatTSh(getCarPricing(car).pricePerDay)}
                            <span className="font-normal text-muted-foreground"> / day</span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            You earn {formatTSh(getPartnerCommissionBreakdown(car).partnerNet)}/day ({100 - PARTNER_COMMISSION_PERCENT}%)
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge className={approval.className}>{approval.label}</Badge>
                          {car.approvalStatus === "rejected" && car.rejectionReason && (
                            <p className="mt-1 break-words text-[11px] text-red-600"><span className="font-medium">Admin feedback:</span> {car.rejectionReason}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            {isApproved ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="View car on website"
                                onClick={() => router.push(`/cars/${getCarSlug(car)}`)}
                              >
                                <ScanEye className="size-4" />
                              </Button>
                            ) : (
                              <>
                                {car.approvalStatus === "draft" && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-[11px]"
                                    disabled={kycStatus === "submitted"}
                                    onClick={() => handleSubmitDraftProposal(car)}
                                  >
                                    <Send className="size-3" />
                                    {kycStatus === "submitted" ? "Waiting KYC" : "Send proposal"}
                                  </Button>
                                )}
                                <Button variant="ghost" size="icon" aria-label="Edit car" onClick={() => openForm(car)}>
                                  <Pencil className="size-4" />
                                </Button>
                                <Button variant="ghost" size="icon" aria-label="Delete car" onClick={() => setDeleteCar(car)}>
                                  <Trash2 className="size-4 text-destructive" />
                                </Button>
                              </>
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
        </section>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        if (!open && uploadingImage) return
        setDialogOpen(open)
      }}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] sm:max-w-4xl overflow-y-auto p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit & resubmit car" : "Submit a car for approval"}</DialogTitle>
            <DialogDescription>
              Your listing will be reviewed by an admin before it goes live on the website.
            </DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="partner-car-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="partner-brand">Make *</Label>
                <Input id="partner-brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-model">Model *</Label>
                <Input id="partner-model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} required />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <Label htmlFor="partner-category">Category *</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(categoryId) => {
                    const category = categories.find((item) => item.id === categoryId)
                    setForm({ ...form, categoryId, categoryName: category?.name || "" })
                  }}
                >
                  <SelectTrigger id="partner-category"><SelectValue placeholder="Select a category" /></SelectTrigger>
                  <SelectContent>
                    {categories.filter((cat) => cat.isActive !== false).map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-year">Year *</Label>
                <Input id="partner-year" type="number" min="1980" max={new Date().getFullYear() + 1} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-price">Daily rate (TSh) *</Label>
                <Input id="partner-price" type="number" min="1" value={form.pricePerDay} onChange={(e) => setForm({ ...form, pricePerDay: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-discount">Discount (%)</Label>
                <Input
                  id="partner-discount"
                  type="number"
                  min="0"
                  max="100"
                  value={form.discountPercent ?? 0}
                  onChange={(e) => setForm({ ...form, discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="partner-seats">Seats</Label>
                <div className="flex h-9 items-center overflow-hidden rounded-md border border-input bg-background shadow-xs">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-full w-9 shrink-0 rounded-none border-r"
                    aria-label="Decrease seats"
                    disabled={(Number(form.seats) || 1) <= 1}
                    onClick={() => setForm({ ...form, seats: Math.max(1, (Number(form.seats) || 1) - 1) })}
                  >
                    <Minus className="size-3.5" />
                  </Button>
                  <input
                    id="partner-seats"
                    type="number"
                    min="1"
                    value={Math.max(1, Number(form.seats) || 1)}
                    onChange={(e) => {
                      const next = Number.parseInt(e.target.value, 10)
                      setForm({ ...form, seats: Number.isNaN(next) ? 1 : Math.max(1, next) })
                    }}
                    className="h-full w-full bg-transparent text-center text-sm font-medium outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-full w-9 shrink-0 rounded-none border-l"
                    aria-label="Increase seats"
                    onClick={() => setForm({ ...form, seats: Math.max(1, (Number(form.seats) || 1) + 1) })}
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="booked">Rented</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Transmission</Label>
                <Select value={form.transmission} onValueChange={(transmission) => setForm({ ...form, transmission })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="automatic">Automatic</SelectItem>
                    <SelectItem value="manual">Manual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Fuel type</Label>
                <Select value={form.fuel} onValueChange={(fuel) => setForm({ ...form, fuel })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="petrol">Petrol</SelectItem>
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="electric">Electric</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <CarImageGalleryEditor
              images={form.images || []}
              uploading={uploadingImage}
              onUpload={uploadCarFiles}
              onSetImage={setCarImage}
              onRemove={(index) => updateCarImages(form.images.filter((_, imageIndex) => imageIndex !== index))}
            />

            <div className="space-y-1.5">
              <Label htmlFor="partner-description">Description *</Label>
              <Input id="partner-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
            </div>

            {(() => {
              const breakdown = getPartnerCommissionBreakdown(form)
              return (
                <div className="space-y-3 rounded-lg border bg-[#f8faf7] p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">Rental commission breakdown</span>
                    <span className="rounded-full bg-[#eef3e9] px-2 py-0.5 font-medium text-[#55713e]">
                      {PARTNER_COMMISSION_PERCENT}% platform fee
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-md border bg-white px-3 py-2">
                      <p className="text-muted-foreground">Listing rate</p>
                      <p className="mt-0.5 text-sm font-semibold text-foreground">{formatTSh(breakdown.effectiveRate)}/day</p>
                    </div>
                    <div className="rounded-md border bg-white px-3 py-2">
                      <p className="text-muted-foreground">Platform fee ({PARTNER_COMMISSION_PERCENT}%)</p>
                      <p className="mt-0.5 text-sm font-semibold text-amber-700">− {formatTSh(breakdown.commissionAmount)}/day</p>
                    </div>
                    <div className="rounded-md border bg-white px-3 py-2">
                      <p className="text-muted-foreground">Your earnings ({100 - PARTNER_COMMISSION_PERCENT}%)</p>
                      <p className="mt-0.5 text-sm font-semibold text-[#55713e]">{formatTSh(breakdown.partnerNet)}/day</p>
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs leading-5 text-foreground">
                    <input
                      type="checkbox"
                      checked={Boolean(form.commissionAccepted)}
                      onChange={(event) => {
                        setForm({ ...form, commissionAccepted: event.target.checked })
                        setError("")
                      }}
                      className="mt-0.5 size-4 rounded accent-[#71855d]"
                    />
                    <span>
                      I accept the <strong>{PARTNER_COMMISSION_PERCENT}% platform commission fee</strong> deducted when this vehicle is rented, and understand it requires admin approval before going live.
                    </span>
                  </label>
                </div>
              )
            })()}
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={uploadingImage} onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              form="partner-car-form"
              disabled={
                submitting ||
                uploadingImage ||
                !form.brand.trim() ||
                !form.model.trim() ||
                !form.categoryId ||
                !categories.some((cat) => cat.id === form.categoryId && cat.isActive !== false) ||
                Number(form.year) < 1980 ||
                Number(form.pricePerDay) <= 0 ||
                (Number(form.seats) || 0) < 1 ||
                getCarImages(form).length === 0 ||
                !form.description.trim() ||
                !form.commissionAccepted
              }
              className="bg-[#71855d] hover:bg-[#61744f]"
            >
              {uploadingImage
                ? "Uploading images..."
                : submitting
                  ? "Saving..."
                  : !isKycApproved
                    ? "Save as draft"
                    : editId
                      ? "Resubmit for approval"
                      : "Submit for approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteCar)} onOpenChange={(open) => { if (!open) setDeleteCar(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this submission?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes <strong>{deleteCar?.brand} {deleteCar?.model}</strong> from your partner submissions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
