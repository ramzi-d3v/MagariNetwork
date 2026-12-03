"use client"

import { useEffect, useState } from "react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { Pencil, Plus, Trash2 } from "lucide-react"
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
import { toast } from "sonner"

const RECOMMENDED_TYPES = ["National ID", "Driving licence", "Passport"]

export default function PartnerDocumentTypeSettings() {
  const [documentTypes, setDocumentTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [name, setName] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!db) {
      setError("Firebase is not configured.")
      setLoading(false)
      return
    }

    return onSnapshot(query(collection(db, "partnerDocumentTypes")), (snapshot) => {
      setDocumentTypes(snapshot.docs.map((documentType) => ({ id: documentType.id, ...documentType.data() })))
      setLoading(false)
      setError("")
    }, (snapshotError) => {
      console.error("[PartnerDocumentSettings] Unable to load document types:", snapshotError)
      setError("Could not load partner document requirements.")
      setLoading(false)
    })
  }, [])

  const openDialog = (documentType = null) => {
    setError("")
    setEditId(documentType?.id || null)
    setName(documentType?.name || "")
    setIsActive(documentType?.isActive !== false)
    setDialogOpen(true)
  }

  const saveDocumentType = async (event) => {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError("Enter a document type.")
      return
    }
    if (documentTypes.some((type) => type.name?.toLowerCase() === cleanName.toLowerCase() && type.id !== editId)) {
      setError("That document type already exists.")
      return
    }

    setSaving(true)
    setError("")
    try {
      const result = editId
        ? await updateDocument("partnerDocumentTypes", editId, { name: cleanName, isActive })
        : await createDocument({ name: cleanName, isActive }, "partnerDocumentTypes")
      if (!result.success) throw result.error || new Error("Unable to save document type.")
      toast.success(editId ? "Document type updated" : "Document type added")
      setDialogOpen(false)
    } catch (saveError) {
      console.error("[PartnerDocumentSettings] Unable to save document type:", saveError)
      setError("Could not save this document type.")
    } finally {
      setSaving(false)
    }
  }

  const seedRecommendedTypes = async () => {
    setSaving(true)
    try {
      for (const typeName of RECOMMENDED_TYPES) {
        if (documentTypes.some((type) => type.name?.toLowerCase() === typeName.toLowerCase())) continue
        const result = await createDocument({ name: typeName, isActive: true }, "partnerDocumentTypes")
        if (!result.success) throw result.error || new Error(`Unable to add ${typeName}.`)
      }
      toast.success("Recommended document types added")
    } catch (seedError) {
      console.error("[PartnerDocumentSettings] Unable to add recommended types:", seedError)
      setError("Could not add all recommended document types.")
    } finally {
      setSaving(false)
    }
  }

  const removeDocumentType = async (documentType) => {
    if (!window.confirm(`Remove "${documentType.name}" from partner requirements?`)) return
    const result = await deleteDocument("partnerDocumentTypes", documentType.id)
    if (!result.success) {
      toast.error("Could not remove this document type.")
      return
    }
    toast.success("Document type removed")
  }

  if (loading) {
    return <div className="flex min-h-32 items-center justify-center"><div className="size-7 animate-spin rounded-full border-b-2 border-gray-800" /></div>
  }

  return (
    <>
      <section className="space-y-3">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold">Partner identity documents ({documentTypes.length})</h2>
            <p className="mt-1 text-xs text-muted-foreground">Active types are required before partners can access their dashboard.</p>
          </div>
          <div className="flex gap-2">
            {!documentTypes.length && (
              <Button variant="outline" size="sm" disabled={saving} onClick={seedRecommendedTypes}>Use recommended types</Button>
            )}
            <Button size="sm" className="gap-2" onClick={() => openDialog()}><Plus className="size-4" />Add document type</Button>
          </div>
        </header>

        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

        {documentTypes.length === 0 ? (
          <p className="border-y py-6 text-sm text-muted-foreground">No document types configured yet. Add types or use the recommended set.</p>
        ) : (
          <div className="border-t">
            {documentTypes.map((documentType) => (
              <div key={documentType.id} className="flex items-center justify-between gap-3 border-b py-2.5">
                <p className="truncate text-sm font-medium">{documentType.name}</p>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={documentType.isActive === false ? "secondary" : "outline"} className="text-[10px]">
                    {documentType.isActive === false ? "Optional" : "Required"}
                  </Badge>
                  <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${documentType.name}`} onClick={() => openDialog(documentType)}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${documentType.name}`} onClick={() => removeDocumentType(documentType)}><Trash2 className="size-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit document type" : "Add document type"}</DialogTitle>
            <DialogDescription>Partners must upload one file for every active document type.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="partner-document-type-form" onSubmit={saveDocumentType} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="partner-document-type-name">Document type</Label>
              <Input id="partner-document-type-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Driving licence" required />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="partner-document-type-active">Required</Label>
                <p className="text-xs text-muted-foreground">Partners must upload this document to continue.</p>
              </div>
              <Switch id="partner-document-type-active" checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" form="partner-document-type-form" disabled={saving}>{saving ? "Saving..." : editId ? "Save changes" : "Add type"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
