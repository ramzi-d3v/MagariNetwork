"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  CarFront,
  Check,
  CircleDollarSign,
  Eye,
  EyeOff,
  ImagePlus,
  Minus,
  Pencil,
  Plus,
  ScanEye,
  Search,
  Trash2,
  XCircle,
} from "lucide-react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
import { uploadImageToCloudinary } from "@/lib/cloudinary-upload"
import { sendEmailNotification } from "@/lib/email/client"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import AdminStatCard from "@/components/AdminStatCard"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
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
import { toast } from "sonner"
import { getCarPricing, getCarSlug, getPartnerCommissionBreakdown, MAX_CAR_IMAGES, PARTNER_COMMISSION_PERCENT } from "@/lib/car-pricing"
import { isDateWithinRange } from "@/lib/date-range"
import { formatTSh } from "@/lib/currency"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import DateRangePicker from "@/components/DateRangePicker"
import CarImageGalleryEditor from "@/components/CarImageGalleryEditor"

const EMPTY_CAR = {
  brand: "",
  model: "",
  categoryId: "",
  categoryName: "",
  year: "",
  pricePerDay: "",
  discountPercent: 0,
  image: "",
  images: [],
  status: "available",
  seats: "",
  transmission: "automatic",
  fuel: "petrol",
  mileage: "",
  description: "",
  isPublished: true,
}

const getCarImages = (car) => [...new Set(
  [car?.image, ...(Array.isArray(car?.images) ? car.images : [])]
    .filter((image) => typeof image === "string" && image.trim())
)].slice(0, MAX_CAR_IMAGES)

export default function AdminCarsPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const [cars, setCars] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY_CAR)
  const [editId, setEditId] = useState(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteCar, setDeleteCar] = useState(null)
  const [rejectCar, setRejectCar] = useState(null)
  const [rejectionReason, setRejectionReason] = useState("")
  const [isRejecting, setIsRejecting] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [listingType, setListingType] = useState("admin")
  const [dateRange, setDateRange] = useState(undefined)
  const admin = isAdmin()

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || !admin)) router.replace("/")
  }, [authUser, isFetchingAuthUser, admin, router])

  useEffect(() => {
    if (!authUser || !admin) return
    if (!db) {
      setError("Firebase is not configured.")
      setLoading(false)
      return
    }

    return onSnapshot(query(collection(db, "cars")), (snapshot) => {
      setCars(snapshot.docs.map((carDoc) => ({ id: carDoc.id, ...carDoc.data() })))
      setLoading(false)
      setError("")
    }, (snapshotError) => {
      console.error("[AdminFleet] Unable to load cars:", snapshotError)
      setError("Unable to load the fleet. Check your connection and permissions.")
      setLoading(false)
    })
  }, [authUser, admin])

  useEffect(() => {
    if (!authUser || !admin || !db) return
    return onSnapshot(query(collection(db, "carCategories")), (snapshot) => {
      setCategories(snapshot.docs.map((categoryDoc) => ({ id: categoryDoc.id, ...categoryDoc.data() })))
    }, (snapshotError) => {
      console.error("[AdminFleet] Unable to load car categories:", snapshotError)
      setError("Could not load car categories. Check Firestore permissions.")
    })
  }, [authUser, admin])

  const sourceCars = useMemo(
    () => cars.filter((car) => listingType === "partners" ? Boolean(car.ownerId) : !car.ownerId),
    [cars, listingType],
  )

  const filteredCars = useMemo(() => sourceCars.filter((car) => {
    const matchesSearch = !search ||
      `${car.brand || ""} ${car.model || ""}`.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === "all" ||
      (filter === "published" && car.isPublished === true) ||
      (filter === "drafts" && car.isPublished !== true) ||
      (filter === "pending" && car.approvalStatus === "pending") ||
      (filter === "rejected" && car.approvalStatus === "rejected")
    return matchesSearch && matchesFilter && isDateWithinRange(car.createdAt, dateRange)
  }), [sourceCars, search, filter, dateRange])

  const adminCarCount = cars.filter((car) => !car.ownerId).length
  const partnerCarCount = cars.filter((car) => Boolean(car.ownerId)).length
  const publishedCount = cars.filter((car) => car.isPublished === true).length
  const pendingApprovalCount = cars.filter((car) => car.approvalStatus === "pending").length
  const draftCount = cars.length - publishedCount
  const availableCount = cars.filter((car) => (car.status || "available") === "available").length
  const stats = [
    { label: "Fleet vehicles", value: cars.length, detail: `${availableCount} available to rent`, icon: CarFront },
    { label: "Published", value: publishedCount, detail: "Visible on website", icon: Eye },
    { label: "Pending / Drafts", value: draftCount, detail: pendingApprovalCount ? `${pendingApprovalCount} awaiting approval` : "Hidden from customers", icon: EyeOff },
    {
      label: "Daily rate from",
      value: cars.length ? formatTSh(Math.min(...cars.map((car) => getCarPricing(car).pricePerDay))) : "—",
      detail: "Lowest daily price",
      icon: CircleDollarSign,
    },
  ]

  const openForm = (car) => {
    setError("")
    setEditId(car?.id || null)
    const images = getCarImages(car)
    setForm(car ? { ...EMPTY_CAR, ...car, images, image: images[0] || "" } : { ...EMPTY_CAR })
    setDialogOpen(true)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError("")
    if (uploadingImage) {
      setError("Wait for image uploads to finish before saving.")
      return
    }
    if (!form.brand.trim() || Number(form.pricePerDay) <= 0) {
      setError("Enter a car make and a daily rate greater than zero.")
      return
    }
    if (!form.categoryId || !categories.some((category) => category.id === form.categoryId && category.isActive !== false)) {
      setError("Choose an active category. Add categories in Settings first.")
      return
    }

    setSubmitting(true)
    try {
      const images = getCarImages({ image: form.images?.[0], images: form.images })
      const carData = { ...form, image: images[0] || "", images }
      delete carData.id
      delete carData.createdAt
      const result = editId
        ? await updateDocument("cars", editId, carData)
        : await createDocument(carData, "cars")
      if (!result.success) throw result.error || new Error("Unable to save this car.")
      toast.success(editId ? "Car listing updated" : "Car listing created")
      setDialogOpen(false)
    } catch (saveError) {
      console.error("[AdminFleet] Unable to save car:", saveError)
      setError("Could not save this listing. Verify your permissions and try again.")
    } finally {
      setSubmitting(false)
    }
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
      console.error("[AdminFleet] Cloudinary image upload failed:", uploadError)
      setError(uploadError.message || "Image upload failed.")
    } finally {
      setUploadingImage(false)
    }
  }

  const updateCarImages = (images) => {
    const nextImages = getCarImages({ images })
    setForm((current) => ({ ...current, images: nextImages, image: nextImages[0] || "" }))
  }

  const handlePublish = async (car) => {
    const nextPublished = car.isPublished !== true
    const result = await updateDocument("cars", car.id, {
      isPublished: nextPublished,
      ...(nextPublished ? { approvalStatus: "approved", rejectionReason: "" } : {}),
    })
    if (!result.success) {
      toast.error("Could not update the listing visibility.")
      return
    }
    toast.success(nextPublished ? "Listing published to website" : "Listing moved to drafts")
  }

  const handleApprove = async (car) => {
    const result = await updateDocument("cars", car.id, {
      approvalStatus: "approved",
      isPublished: true,
      rejectionReason: "",
    })
    if (!result.success) {
      toast.error("Could not approve this car listing.")
      return
    }
    sendEmailNotification({
      type: "car_reviewed",
      status: "approved",
      ownerEmail: car.ownerEmail,
      carTitle: `${car.brand || ""} ${car.model || ""}`.trim(),
    })
    toast.success("Car approved and published to website")
  }

  const handleReject = async () => {
    if (!rejectCar || !rejectionReason.trim()) return
    setIsRejecting(true)
    const result = await updateDocument("cars", rejectCar.id, {
      approvalStatus: "rejected",
      isPublished: false,
      rejectionReason: rejectionReason.trim(),
    })
    if (!result.success) {
      toast.error("Could not reject this car listing.")
      setIsRejecting(false)
      return
    }
    sendEmailNotification({
      type: "car_reviewed",
      status: "rejected",
      ownerEmail: rejectCar.ownerEmail,
      carTitle: `${rejectCar.brand || ""} ${rejectCar.model || ""}`.trim(),
      rejectionReason: rejectionReason.trim(),
    })
    toast.success("Car listing rejected")
    setRejectCar(null)
    setRejectionReason("")
    setIsRejecting(false)
  }

  const handleDelete = async () => {
    if (!deleteCar) return
    const result = await deleteDocument("cars", deleteCar.id)
    if (!result.success) {
      toast.error("Could not delete the car listing.")
      return
    }
    toast.success("Car listing deleted")
    setDeleteCar(null)
  }

  if (isFetchingAuthUser || loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  return (
    <div className="min-h-full bg-[#f8faf7] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-muted-foreground">Workspace / Fleet</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Car listings</h1>
            <p className="mt-1 text-sm text-muted-foreground">Create, preview, and publish the cars shown on your website.</p>
          </div>
          <Button onClick={() => openForm(null)} className="gap-2">
            <Plus className="size-4" /> Add car listing
          </Button>
        </header>

        <Tabs value={listingType} onValueChange={setListingType}>
          <TabsList className="grid h-auto w-full max-w-md grid-cols-2">
            <TabsTrigger value="admin">Admin listings ({adminCarCount})</TabsTrigger>
            <TabsTrigger value="partners">Partner listings ({partnerCarCount})</TabsTrigger>
          </TabsList>
        </Tabs>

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
                  aria-label="Search cars"
                  placeholder="Search by make or model..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All listings</SelectItem>
                  <SelectItem value="pending">Pending approval ({pendingApprovalCount})</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="drafts">Drafts</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
              <DateRangePicker value={dateRange} onChange={setDateRange} />
            </div>

            {error && <Alert variant="destructive"><AlertCircle className="size-4" /><AlertDescription>{error}</AlertDescription></Alert>}

            {filteredCars.length === 0 ? (
              <div className="flex flex-col items-center rounded-lg border border-dashed py-14 text-center">
                <ImagePlus className="mb-3 size-8 text-muted-foreground" />
                <p className="font-medium">{sourceCars.length ? "No listings match these filters" : listingType === "partners" ? "No partner listings yet" : "Your fleet is empty"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {sourceCars.length ? "Change your search or filter." : listingType === "partners" ? "Partner-submitted cars will appear here for review." : "Create a car listing to show it on the website."}
                </p>
                {!sourceCars.length && listingType === "admin" && <Button variant="outline" className="mt-4 gap-2" onClick={() => openForm(null)}><Plus className="size-4" />Add your first car</Button>}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] table-fixed border-y text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="w-[23%] px-3 py-2.5 font-medium">Vehicle</th>
                      <th className="w-[21%] px-3 py-2.5 font-medium">Details</th>
                      <th className="w-[15%] px-3 py-2.5 font-medium">Rate</th>
                      <th className="w-[13%] px-3 py-2.5 font-medium">Visibility</th>
                      <th className="w-[12%] px-3 py-2.5 font-medium">Status</th>
                      <th className="w-[16%] px-3 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y bg-background">
                    {filteredCars.map((car) => (
                      <tr key={car.id} className="align-top transition-colors hover:bg-muted/30">
                        <td className="px-3 py-2.5"><div className="flex items-center gap-2">{car.image ? <img src={car.image} alt={`${car.brand} ${car.model || ""}`} className="size-8 shrink-0 rounded bg-muted object-cover" onError={(event) => { event.currentTarget.style.display = "none" }} /> : <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground"><CarFront className="size-4" /></span>}<div className="min-w-0"><p className="truncate font-medium">{car.brand} {car.model}</p>{car.categoryName && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{car.categoryName}</p>}{car.ownerName && <p className="mt-0.5 truncate text-[11px] text-[#55713e]">Partner: {car.ownerName}</p>}</div></div></td>
                        <td className="px-3 py-2.5 text-muted-foreground">{[car.year, car.transmission, car.fuel, car.seats ? `${car.seats} seats` : ""].filter(Boolean).join(" · ") || "—"}</td>
                        <td className="px-3 py-2.5"><p className="font-medium">{formatTSh(getCarPricing(car).pricePerDay)}<span className="font-normal text-muted-foreground"> / day</span></p>{getCarPricing(car).hasDiscount && <p className="text-[11px] text-muted-foreground">{getCarPricing(car).discountPercent}% off</p>}{car.ownerId && <p className="mt-0.5 text-[11px] text-[#55713e]">{car.commissionRate ?? PARTNER_COMMISSION_PERCENT}% fee · Net {formatTSh(getPartnerCommissionBreakdown(car).partnerNet)}</p>}</td>
                        <td className="px-3 py-2.5">
                          {car.approvalStatus === "pending" ? (
                            <Badge className="bg-amber-100 text-amber-800">Pending approval</Badge>
                          ) : car.approvalStatus === "rejected" ? (
                            <Badge className="bg-red-100 text-red-700">Rejected</Badge>
                          ) : (
                            <Badge className={car.isPublished ? "bg-[#e8f1e2] text-[#55713e]" : "bg-muted text-muted-foreground"}>{car.isPublished ? "Published" : "Draft"}</Badge>
                          )}
                        </td>
                        <td className="px-3 py-2.5"><span className="capitalize text-muted-foreground">{car.status || "available"}</span></td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            {listingType === "partners" ? (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label="Approve and publish car"
                                      className="text-[#55713e] hover:bg-[#e8f1e2]"
                                      disabled={car.approvalStatus === "approved" || car.isPublished === true}
                                      onClick={() => handleApprove(car)}
                                    ><Check className="size-4" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve & publish</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label="Reject car"
                                      className="text-destructive hover:bg-red-50"
                                      disabled={car.approvalStatus === "rejected"}
                                      onClick={() => {
                                        setRejectCar(car)
                                        setRejectionReason("")
                                      }}
                                    ><XCircle className="size-4" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Reject</TooltipContent>
                                </Tooltip>
                              </>
                            ) : car.approvalStatus === "pending" && (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Approve and publish car" className="text-[#55713e] hover:bg-[#e8f1e2]" onClick={() => handleApprove(car)}><Check className="size-4" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve & publish</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Reject car" className="text-destructive hover:bg-red-50" onClick={() => handleReject(car)}><XCircle className="size-4" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Reject</TooltipContent>
                                </Tooltip>
                              </>
                            )}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label="View car details"
                                  onClick={() => router.push(`/cars/${getCarSlug(car)}${car.isPublished === true ? "" : "?preview=1"}`)}
                                ><ScanEye className="size-4" /></Button>
                              </TooltipTrigger>
                              <TooltipContent>View car details</TooltipContent>
                            </Tooltip>
                            {listingType === "admin" && (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Edit car" onClick={() => openForm(car)}><Pencil className="size-4" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Edit car</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label={car.isPublished ? "Unpublish car" : "Publish car"} onClick={() => handlePublish(car)}>{car.isPublished ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>
                                  </TooltipTrigger>
                                  <TooltipContent>{car.isPublished ? "Unpublish car" : "Publish car"}</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Delete car" onClick={() => setDeleteCar(car)}><Trash2 className="size-4 text-destructive" /></Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Delete car</TooltipContent>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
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
            <DialogTitle>{editId ? "Edit car listing" : "Add a car"}</DialogTitle>
            <DialogDescription>Published listings appear on the website as soon as they are saved.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="car-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="brand">Make *</Label>
                <Input id="brand" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model">Model</Label>
                <Input id="model" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <Label htmlFor="car-category">Category *</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(categoryId) => {
                    const category = categories.find((item) => item.id === categoryId)
                    setForm({ ...form, categoryId, categoryName: category?.name || "" })
                  }}
                >
                  <SelectTrigger id="car-category"><SelectValue placeholder="Select a category" /></SelectTrigger>
                  <SelectContent>
                    {categories.filter((category) => category.isActive !== false).map((category) => (
                      <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {categories.filter((category) => category.isActive !== false).length === 0 && (
                  <p className="text-xs text-muted-foreground">Create an active category in <a className="underline" href="/admin/settings">Settings</a> first.</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="year">Year</Label>
                <Input id="year" type="number" value={form.year} onChange={(event) => setForm({ ...form, year: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pricePerDay">Daily rate (TSh) *</Label>
                <Input id="pricePerDay" type="number" min="1" value={form.pricePerDay} onChange={(event) => setForm({ ...form, pricePerDay: event.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discountPercent">Discount (%)</Label>
                <Input
                  id="discountPercent"
                  type="number"
                  min="0"
                  max="100"
                  value={form.discountPercent ?? 0}
                  onChange={(event) => setForm({ ...form, discountPercent: Math.min(100, Math.max(0, Number(event.target.value) || 0)) })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="seats">Seats</Label>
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
                    id="seats"
                    type="number"
                    min="1"
                    value={Math.max(1, Number(form.seats) || 1)}
                    onChange={(event) => {
                      const next = Number.parseInt(event.target.value, 10)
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
              <Label htmlFor="description">Description</Label>
              <Input id="description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </div>
            {Number(form.pricePerDay) > 0 && (
              <div className="rounded-lg bg-muted/60 p-3 text-sm sm:col-span-2">
                <p className="font-medium">Customer rate preview</p>
                <p className="mt-1 text-muted-foreground">
                  {formatTSh(getCarPricing(form).pricePerDay)} per day
                  {getCarPricing(form).hasDiscount && ` (was ${formatTSh(form.pricePerDay)}; ${getCarPricing(form).discountPercent}% off)`}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="isPublished">Publish on website</Label>
                <p className="text-xs text-muted-foreground">Customers can see and book published cars.</p>
              </div>
              <Switch id="isPublished" checked={form.isPublished} onCheckedChange={(isPublished) => setForm({ ...form, isPublished })} />
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={uploadingImage} onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" form="car-form" disabled={submitting || uploadingImage}>{uploadingImage ? "Uploading images..." : submitting ? "Saving..." : editId ? "Save changes" : "Create listing"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectCar)}
        onOpenChange={(open) => {
          if (isRejecting) return
          if (!open) {
            setRejectCar(null)
            setRejectionReason("")
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reject {rejectCar ? `${rejectCar.brand} ${rejectCar.model || ""}` : "car listing"}?</DialogTitle>
            <DialogDescription>
              Give the partner a clear reason so they know what to fix before resubmitting.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejection-reason">Reason for rejection *</Label>
            <textarea
              id="rejection-reason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Explain what needs to be corrected..."
              maxLength={1000}
              required
              className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRejecting}
              onClick={() => {
                setRejectCar(null)
                setRejectionReason("")
              }}
            >Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isRejecting || !rejectionReason.trim()}
              onClick={handleReject}
            >
              {isRejecting ? "Rejecting..." : "Reject listing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteCar)} onOpenChange={(open) => { if (!open) setDeleteCar(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this car listing?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteCar ? `${deleteCar.brand} ${deleteCar.model || ""} will be removed from the fleet and website.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete listing</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
