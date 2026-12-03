"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import PaymentMethodSettings from "@/components/PaymentMethodSettings"
import PartnerDocumentTypeSettings from "@/components/PartnerDocumentTypeSettings"
import { PARTNER_DOCUMENT_VERIFICATION_ENABLED } from "@/lib/feature-flags"

export default function AdminSettingsPage() {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isAdmin } = useAuth()
  const admin = isAdmin()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [name, setName] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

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
    return onSnapshot(query(collection(db, "carCategories")), (snapshot) => {
      setCategories(snapshot.docs.map((categoryDoc) => ({ id: categoryDoc.id, ...categoryDoc.data() })))
      setLoading(false)
    }, (snapshotError) => {
      console.error("[AdminSettings] Unable to load car categories:", snapshotError)
      setError("Could not load categories. Check Firestore permissions.")
      setLoading(false)
    })
  }, [authUser, admin])

  const openDialog = (category = null) => {
    setError("")
    setEditId(category?.id || null)
    setName(category?.name || "")
    setIsActive(category?.isActive !== false)
    setDialogOpen(true)
  }

  const saveCategory = async (event) => {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError("Enter a category name.")
      return
    }
    if (categories.some((category) => category.name?.toLowerCase() === cleanName.toLowerCase() && category.id !== editId)) {
      setError("A category with this name already exists.")
      return
    }

    setSaving(true)
    setError("")
    try {
      const result = editId
        ? await updateDocument("carCategories", editId, { name: cleanName, isActive })
        : await createDocument({ name: cleanName, isActive }, "carCategories")
      if (!result.success) throw result.error || new Error("Unable to save category.")
      toast.success(editId ? "Category updated" : "Category added")
      setDialogOpen(false)
    } catch (saveError) {
      console.error("[AdminSettings] Unable to save category:", saveError)
      setError("Could not save this category. Check your permissions and try again.")
    } finally {
      setSaving(false)
    }
  }

  const removeCategory = async (category) => {
    if (!window.confirm(`Delete the "${category.name}" category? Cars assigned to it will keep their saved category name.`)) return
    const result = await deleteDocument("carCategories", category.id)
    if (!result.success) {
      toast.error("Could not delete the category.")
      return
    }
    toast.success("Category deleted")
  }

  if (isFetchingAuthUser || loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  return (
    <div className="min-h-full bg-gray-50/70 p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <div>
            <p className="text-sm text-muted-foreground">Workspace / Settings</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Settings</h1>
            <p className="mt-1 text-sm text-muted-foreground">Manage car categories and the payment options renters can select.</p>
          </div>
        </header>

        {error && !dialogOpen && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

        <Tabs defaultValue="categories" className="space-y-4">
          <TabsList className={`grid h-10 w-full rounded-md bg-white ${PARTNER_DOCUMENT_VERIFICATION_ENABLED ? "max-w-lg grid-cols-3" : "max-w-sm grid-cols-2"}`}>
            <TabsTrigger value="categories">Car categories</TabsTrigger>
            <TabsTrigger value="payments">Payment methods</TabsTrigger>
            {PARTNER_DOCUMENT_VERIFICATION_ENABLED && <TabsTrigger value="partner-documents">Partner documents</TabsTrigger>}
          </TabsList>

          <TabsContent value="categories">
            <section className="space-y-3">
              <header className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold">Categories ({categories.length})</h2>
                <Button onClick={() => openDialog()} size="sm" className="gap-2"><Plus className="size-4" />Add category</Button>
              </header>
              <div className="border-t">
                {categories.length === 0 ? (
                  <div className="border-b py-6 text-sm text-muted-foreground">
                    No categories yet. Add one before assigning cars.
                  </div>
                ) : categories.map((category) => (
                  <div key={category.id} className="flex items-center justify-between gap-3 border-b py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <FolderTree className="size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{category.name}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={category.isActive === false ? "secondary" : "outline"} className="text-[10px]">
                          {category.isActive === false ? "Hidden" : "Active"}
                      </Badge>
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${category.name}`} onClick={() => openDialog(category)}><Pencil className="size-4" /></Button>
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${category.name}`} onClick={() => removeCategory(category)}><Trash2 className="size-4 text-destructive" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="payments">
            <PaymentMethodSettings />
          </TabsContent>

          {PARTNER_DOCUMENT_VERIFICATION_ENABLED && (
            <TabsContent value="partner-documents">
              <PartnerDocumentTypeSettings />
            </TabsContent>
          )}
        </Tabs>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit category" : "Add category"}</DialogTitle>
            <DialogDescription>Active categories can be selected on car listings.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="category-form" onSubmit={saveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="category-name">Category name</Label>
              <Input id="category-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="SUV" required />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="category-active">Active</Label>
                <p className="text-xs text-muted-foreground">Available to choose on new listings.</p>
              </div>
              <Switch id="category-active" checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" form="category-form" disabled={saving}>{saving ? "Saving..." : editId ? "Save changes" : "Add category"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
