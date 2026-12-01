"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  CarFront,
  CircleDollarSign,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  ScanEye,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import { getCarPricing, getCarSlug } from "@/lib/car-pricing"
import { isDateWithinRange } from "@/lib/date-range"
import { formatTSh } from "@/lib/currency"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import DateRangePicker from "@/components/DateRangePicker"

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

const MAX_CAR_IMAGES = 5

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
  const [submitting, setSubmitting] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState("")
  const [imageUrlDraft, setImageUrlDraft] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [dateRange, setDateRange] = useState(undefined)
  const imageInputRef = useRef(null)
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

  const filteredCars = useMemo(() => cars.filter((car) => {
    const matchesSearch = !search ||
      `${car.brand || ""} ${car.model || ""}`.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === "all" ||
      (filter === "published" && car.isPublished === true) ||
      (filter === "drafts" && car.isPublished !== true)
    return matchesSearch && matchesFilter && isDateWithinRange(car.createdAt, dateRange)
  }), [cars, search, filter, dateRange])

  const stats = [
    { label: "Fleet vehicles", value: cars.length, icon: CarFront },
    { label: "Published", value: cars.filter((car) => car.isPublished === true).length, icon: Eye },
    { label: "Drafts", value: cars.filter((car) => car.isPublished !== true).length, icon: EyeOff },
    { label: "Daily rate from", value: cars.length ? formatTSh(Math.min(...cars.map((car) => getCarPricing(car).pricePerDay))) : "—", icon: CircleDollarSign },
  ]

  const openForm = (car) => {
    setError("")
    setImageUrlDraft("")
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

  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ""
    if (!files.length) return
    const currentCount = form.images?.length || 0
    if (files.length > MAX_CAR_IMAGES - currentCount) {
      setError(`You can add up to ${MAX_CAR_IMAGES} images per car. Remove an image before adding more.`)
      return
    }
    if (files.some((file) => !file.type.startsWith("image/"))) {
      setError("Choose image files only.")
      return
    }
    if (files.some((file) => file.size > 10 * 1024 * 1024)) {
      setError("Each image must be 10 MB or smaller.")
      return
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
    if (!cloudName || !uploadPreset) {
      setError("Cloudinary is not configured. Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET, or paste an image URL.")
      return
    }

    setUploadingImage(true)
    setError("")
    try {
      for (const file of files) {
        const body = new FormData()
        body.append("file", file)
        body.append("upload_preset", uploadPreset)
        const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
          method: "POST",
          body,
        })
        const result = await response.json()
        if (!response.ok || !result.secure_url) {
          throw new Error(result.error?.message || "Cloudinary upload failed.")
        }
        setForm((current) => {
          const images = getCarImages({ images: [...(current.images || []), result.secure_url] })
          return { ...current, images, image: images[0] || "" }
        })
      }
      toast.success(files.length === 1 ? "Image uploaded" : `${files.length} images uploaded`)
    } catch (uploadError) {
      console.error("[AdminFleet] Cloudinary image upload failed:", uploadError)
      setError(uploadError.message || "Image upload failed.")
    } finally {
      setUploadingImage(false)
    }
  }

  const addImageUrl = () => {
    const url = imageUrlDraft.trim()
    if (!url) return
    try {
      const parsedUrl = new URL(url)
      if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error()
    } catch {
      setError("Enter a valid image URL.")
      return
    }
    const images = form.images || []
    if (images.length >= MAX_CAR_IMAGES) {
      setError(`You can add up to ${MAX_CAR_IMAGES} images per car.`)
      return
    }
    if (images.includes(url)) {
      setError("That image is already in the gallery.")
      return
    }
    setForm((current) => {
      const nextImages = getCarImages({ images: [...(current.images || []), url] })
      return { ...current, images: nextImages, image: nextImages[0] || "" }
    })
    setImageUrlDraft("")
    setError("")
  }

  const updateCarImages = (images) => {
    const nextImages = getCarImages({ images })
    setForm((current) => ({ ...current, images: nextImages, image: nextImages[0] || "" }))
  }

  const handlePublish = async (car) => {
    const result = await updateDocument("cars", car.id, { isPublished: car.isPublished !== true })
    if (!result.success) {
      toast.error("Could not update the listing visibility.")
      return
    }
    toast.success(car.isPublished ? "Listing moved to drafts" : "Listing published")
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
            <Plus className="size-4" /> Add car
          </Button>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="mt-1 text-2xl font-semibold">{value}</p>
                </div>
                <span className="flex size-10 items-center justify-center rounded-lg bg-gray-100 text-gray-700">
                  <Icon className="size-5" />
                </span>
              </CardContent>
            </Card>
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
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="drafts">Drafts</SelectItem>
                </SelectContent>
              </Select>
              <DateRangePicker value={dateRange} onChange={setDateRange} />
            </div>

            {error && <Alert variant="destructive"><AlertCircle className="size-4" /><AlertDescription>{error}</AlertDescription></Alert>}

            {filteredCars.length === 0 ? (
              <div className="flex flex-col items-center rounded-lg border border-dashed py-14 text-center">
                <ImagePlus className="mb-3 size-8 text-muted-foreground" />
                <p className="font-medium">{cars.length ? "No listings match these filters" : "Your fleet is empty"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {cars.length ? "Change your search or filter." : "Create a car listing to show it on the website."}
                </p>
                {!cars.length && <Button variant="outline" className="mt-4 gap-2" onClick={() => openForm(null)}><Plus className="size-4" />Add your first car</Button>}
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
                        <td className="px-3 py-2.5"><div className="flex items-center gap-2">{car.image ? <img src={car.image} alt={`${car.brand} ${car.model || ""}`} className="size-8 shrink-0 rounded bg-muted object-cover" onError={(event) => { event.currentTarget.style.display = "none" }} /> : <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground"><CarFront className="size-4" /></span>}<div className="min-w-0"><p className="truncate font-medium">{car.brand} {car.model}</p>{car.categoryName && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{car.categoryName}</p>}</div></div></td>
                        <td className="px-3 py-2.5 text-muted-foreground">{[car.year, car.transmission, car.fuel, car.seats ? `${car.seats} seats` : ""].filter(Boolean).join(" · ") || "—"}</td>
                        <td className="px-3 py-2.5"><p className="font-medium">{formatTSh(getCarPricing(car).pricePerDay)}<span className="font-normal text-muted-foreground"> / day</span></p>{getCarPricing(car).hasDiscount && <p className="text-[11px] text-muted-foreground">{getCarPricing(car).discountPercent}% off</p>}</td>
                        <td className="px-3 py-2.5"><Badge className={car.isPublished ? "bg-[#e8f1e2] text-[#55713e]" : "bg-muted text-muted-foreground"}>{car.isPublished ? "Published" : "Draft"}</Badge></td>
                        <td className="px-3 py-2.5"><span className="capitalize text-muted-foreground">{car.status || "available"}</span></td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label="View car details" onClick={() => router.push(`/cars/${getCarSlug(car)}`)}><ScanEye className="size-4" /></Button>
                              </TooltipTrigger>
                              <TooltipContent>View car details</TooltipContent>
                            </Tooltip>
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
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit car listing" : "Add a car"}</DialogTitle>
            <DialogDescription>Published listings appear on the website as soon as they are saved.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="car-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="brand">Make *</Label>
                <Input id="brand" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model">Model</Label>
                <Input id="model" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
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
              <div className="space-y-1.5">
                <Label htmlFor="seats">Seats</Label>
                <Input id="seats" type="number" value={form.seats} onChange={(event) => setForm({ ...form, seats: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="automatic">Automatic</SelectItem>
                    <SelectItem value="manual">Manual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Fuel type</Label>
                <Select value={form.fuel} onValueChange={(fuel) => setForm({ ...form, fuel })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="petrol">Petrol</SelectItem>
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="electric">Electric</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <Label>Car images</Label>
                <span className="text-xs text-muted-foreground">{form.images?.length || 0}/{MAX_CAR_IMAGES}</span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
                <Button type="button" variant="outline" size="sm" className="gap-2" disabled={uploadingImage || (form.images?.length || 0) >= MAX_CAR_IMAGES} onClick={() => imageInputRef.current?.click()}>
                  <Upload className="size-4" />{uploadingImage ? "Uploading..." : "Upload images"}
                </Button>
                <span className="self-center text-xs text-muted-foreground">Up to five images, 10 MB each.</span>
              </div>
              <div className="flex gap-2">
                <Input
                  aria-label="Image URL"
                  type="url"
                  placeholder="Paste an image URL..."
                  value={imageUrlDraft}
                  disabled={uploadingImage || (form.images?.length || 0) >= MAX_CAR_IMAGES}
                  onChange={(event) => setImageUrlDraft(event.target.value)}
                />
                <Button type="button" variant="secondary" disabled={uploadingImage || !imageUrlDraft.trim() || (form.images?.length || 0) >= MAX_CAR_IMAGES} onClick={addImageUrl}>Add URL</Button>
              </div>
              {(form.images || []).length > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                  {form.images.map((image, index) => (
                    <div key={`${image}-${index}`} className="relative overflow-hidden rounded-md border bg-muted">
                      <img src={image} alt={`Car photo ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                      <div className="flex items-center justify-between gap-1 p-1.5">
                        {index === 0
                          ? <span className="flex items-center gap-1 text-xs font-medium text-foreground"><Star className="size-3.5 fill-current" />Cover</span>
                          : <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={uploadingImage} onClick={() => updateCarImages([image, ...form.images.filter((_, itemIndex) => itemIndex !== index)])}>Set cover</Button>}
                        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Remove car photo ${index + 1}`} disabled={uploadingImage} onClick={() => updateCarImages(form.images.filter((_, itemIndex) => itemIndex !== index))}>
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
