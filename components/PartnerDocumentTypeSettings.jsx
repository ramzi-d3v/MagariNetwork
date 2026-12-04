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
import { getDocumentNumberLength, requiresBackSide } from "@/components/DocumentNumberOtpInput"
import { toast } from "sonner"

const RECOMMENDED_TYPES = [
  { name: "National ID", numberLength: 20, requiresBackSide: true },
  { name: "Driving licence", numberLength: 10, requiresBackSide: true },
  { name: "Passport", numberLength: 9, requiresBackSide: false },
]

export default function PartnerDocumentTypeSettings() {
  const [documentTypes, setDocumentTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [name, setName] = useState("")
  const [numberLength, setNumberLength] = useState("10")
  const [needsBackSide, setNeedsBackSide] = useState(true)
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
    setNumberLength(String(documentType ? getDocumentNumberLength(documentType) : 10))
    setNeedsBackSide(documentType ? requiresBackSide(documentType) : true)
    setIsActive(documentType?.isActive !== false)
    setDialogOpen(true)
  }

  const saveDocumentType = async (event) => {
    event.preventDefault()
    const cleanName = name.trim()
    const parsedLength = Number(numberLength)
    if (!cleanName) {
      setError("Enter a document type.")
      return
    }
    if (!Number.isInteger(parsedLength) || parsedLength < 4 || parsedLength > 24) {
      setError("Document number length must be between 4 and 24 characters.")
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
        ? await updateDocument("partnerDocumentTypes", editId, { name: cleanName, numberLength: parsedLength, requiresBackSide: needsBackSide, isActive })
        : await createDocument({ name: cleanName, numberLength: parsedLength, requiresBackSide: needsBackSide, isActive }, "partnerDocumentTypes")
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
      for (const recommended of RECOMMENDED_TYPES) {
        if (documentTypes.some((type) => type.name?.toLowerCase() === recommended.name.toLowerCase())) continue
        const result = await createDocument({ name: recommended.name, numberLength: recommended.numberLength, requiresBackSide: recommended.requiresBackSide, isActive: true }, "partnerDocumentTypes")
        if (!result.success) throw result.error || new Error(`Unable to add ${recommended.name}.`)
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
            <p className="mt-1 text-xs text-muted-foreground">Active types appear in the partner KYC selector. Partners must select and upload one before accessing their dashboard.</p>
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
                    {documentType.isActive === false ? "Hidden" : "Active"}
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
            <DialogDescription>Active types can be selected by partners during KYC verification.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="partner-document-type-form" onSubmit={saveDocumentType} className="space-y-4">
              <div className="space-y-1.5">
              <Label htmlFor="partner-document-type-name">Document type</Label>
              <Input id="partner-document-type-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Driving licence" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="partner-document-type-length">Document number length</Label>
              <Input
                id="partner-document-type-length"
                type="number"
                min={4}
                max={24}
                value={numberLength}
                onChange={(event) => setNumberLength(event.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">Number of OTP-style character boxes shown to partners (4–24).</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="partner-document-type-back">Requires front & back</Label>
                <p className="text-xs text-muted-foreground">Ask partners for both sides (off for single-page documents like passports).</p>
              </div>
              <Switch id="partner-document-type-back" checked={needsBackSide} onCheckedChange={setNeedsBackSide} />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="partner-document-type-active">Active</Label>
                <p className="text-xs text-muted-foreground">Show this option in the partner KYC document selector.</p>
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
