"use client"

import { useEffect, useMemo, useState } from "react"
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore"
import { FileCheck2, FileUp, Loader2 } from "lucide-react"
import { auth, db } from "@/firebase/firebaseInit"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024
const ALLOWED_DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"]

export default function PartnerVerificationGate({ uid, children }) {
  const [documentTypes, setDocumentTypes] = useState([])
  const [verification, setVerification] = useState(null)
  const [typesLoading, setTypesLoading] = useState(true)
  const [verificationLoading, setVerificationLoading] = useState(true)
  const [selectedTypeId, setSelectedTypeId] = useState("")
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!db) {
      setError("Firebase is not configured.")
      setTypesLoading(false)
      setVerificationLoading(false)
      return
    }

    const unsubscribeTypes = onSnapshot(collection(db, "partnerDocumentTypes"), (snapshot) => {
      setDocumentTypes(snapshot.docs.map((documentType) => ({ id: documentType.id, ...documentType.data() })))
      setTypesLoading(false)
    }, (loadError) => {
      console.error("[PartnerVerification] Unable to load document requirements:", loadError)
      setError("Could not load the partner document requirements.")
      setTypesLoading(false)
    })

    const unsubscribeVerification = onSnapshot(doc(db, "partnerVerifications", uid), (snapshot) => {
      setVerification(snapshot.exists() ? snapshot.data() : null)
      setVerificationLoading(false)
    }, (loadError) => {
      console.error("[PartnerVerification] Unable to load verification documents:", loadError)
      setError("Could not load your verification status.")
      setVerificationLoading(false)
    })

    return () => {
      unsubscribeTypes()
      unsubscribeVerification()
    }
  }, [uid])

  const requiredTypes = useMemo(
    () => documentTypes.filter((documentType) => documentType.isActive !== false),
    [documentTypes],
  )
  const documents = verification?.documents || {}
  const missingTypes = requiredTypes.filter((documentType) => !documents[documentType.id]?.cloudinaryPublicId)
  const isComplete = requiredTypes.length > 0 && missingTypes.length === 0 && verification?.status === "submitted"
  const selectedType = requiredTypes.find((documentType) => documentType.id === selectedTypeId)

  useEffect(() => {
    if (!requiredTypes.some((documentType) => documentType.id === selectedTypeId)) {
      setSelectedTypeId(missingTypes[0]?.id || requiredTypes[0]?.id || "")
    }
  }, [requiredTypes, missingTypes, selectedTypeId])

  const uploadDocument = async () => {
    if (!selectedType || !selectedFile) {
      setError("Choose a document type and file.")
      return
    }
    if (!ALLOWED_DOCUMENT_TYPES.includes(selectedFile.type)) {
      setError("Use a JPG, PNG, WEBP, or PDF document.")
      return
    }
    if (selectedFile.size > MAX_DOCUMENT_SIZE) {
      setError("Each document must be 10 MB or smaller.")
      return
    }
    if (!db || !auth?.currentUser) {
      setError("Sign in again before uploading verification documents.")
      return
    }

    setUploading(true)
    setError("")
    try {
      const token = await auth.currentUser.getIdToken()
      const body = new FormData()
      body.append("file", selectedFile)
      body.append("documentTypeId", selectedType.id)
      const response = await fetch("/api/cloudinary/partner-document", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      })
      const result = await response.json()
      if (!response.ok || !result.public_id) {
        throw new Error(result.error || "Document upload failed.")
      }
      const nextDocuments = {
        ...documents,
        [selectedType.id]: {
          typeId: selectedType.id,
          typeName: selectedType.name,
          fileName: selectedFile.name,
          resourceType: result.resource_type,
          format: result.format,
          cloudinaryType: result.type,
          cloudinaryPublicId: result.public_id,
        },
      }

      await setDoc(doc(db, "partnerVerifications", uid), {
        ownerId: uid,
        documents: nextDocuments,
        status: "in_progress",
        updatedAt: serverTimestamp(),
      }, { merge: true })
      setVerification((current) => ({ ...current, ownerId: uid, documents: nextDocuments, status: "in_progress" }))
      setSelectedFile(null)
      toast.success(`${selectedType.name} uploaded`)
    } catch (uploadError) {
      console.error("[PartnerVerification] Document upload failed:", uploadError)
      setError("Could not upload this document. Check your connection and try again.")
    } finally {
      setUploading(false)
    }
  }

  const submitDocuments = async () => {
    if (!db || missingTypes.length) return
    setSubmitting(true)
    setError("")
    try {
      await setDoc(doc(db, "partnerVerifications", uid), {
        ownerId: uid,
        documents,
        status: "submitted",
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true })
      setVerification((current) => ({ ...current, ownerId: uid, documents, status: "submitted" }))
      toast.success("Verification documents submitted")
    } catch (submitError) {
      console.error("[PartnerVerification] Unable to submit documents:", submitError)
      setError("Could not submit your documents. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (typesLoading || verificationLoading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-[#71855d]" />
      </div>
    )
  }

  if (isComplete) return children

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#f8faf7] px-4 py-10 md:px-8">
      <Card className="mx-auto max-w-2xl shadow-sm">
        <CardHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
            <FileCheck2 className="size-5" />
          </div>
          <CardTitle>Verify your partner account</CardTitle>
          <CardDescription>
            Upload the required identity documents to continue to your dashboard. They are stored as authenticated Cloudinary assets, not public image URLs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          {requiredTypes.length === 0 ? (
            <Alert>
              <AlertDescription>
                Partner document requirements have not been configured. Please contact an administrator before continuing.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="verification-document-type">Document type</Label>
                <Select
                  value={selectedTypeId}
                  onValueChange={(typeId) => {
                    setSelectedTypeId(typeId)
                    setSelectedFile(null)
                  }}
                >
                  <SelectTrigger id="verification-document-type"><SelectValue placeholder="Choose a document type" /></SelectTrigger>
                  <SelectContent>
                    {requiredTypes.map((documentType) => (
                      <SelectItem key={documentType.id} value={documentType.id}>
                        {documentType.name}{documents[documentType.id]?.cloudinaryPublicId ? " (uploaded)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="verification-file">Identity document</Label>
                <Input
                  id="verification-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] || null)
                    event.target.value = ""
                  }}
                  disabled={uploading}
                />
                <p className="text-xs text-muted-foreground">JPG, PNG, WEBP, or PDF. Maximum file size: 10 MB.</p>
                {selectedFile && <p className="text-xs text-muted-foreground">Selected: {selectedFile.name}</p>}
              </div>

              <Button type="button" variant="outline" className="gap-2" onClick={uploadDocument} disabled={uploading || !selectedFile || !selectedType}>
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                {uploading ? "Uploading..." : documents[selectedTypeId]?.cloudinaryPublicId ? "Replace document" : "Upload document"}
              </Button>

              <div className="space-y-2 rounded-lg border bg-muted/20 p-4">
                <h2 className="text-sm font-medium">Required documents</h2>
                {requiredTypes.map((documentType) => {
                  const uploadedDocument = documents[documentType.id]
                  const isUploaded = Boolean(uploadedDocument?.cloudinaryPublicId)
                  return (
                    <div key={documentType.id} className="flex items-center justify-between gap-3 border-t py-2 first:border-0 first:pt-0">
                      <div className="min-w-0">
                        <p className="text-sm">{documentType.name}</p>
                        {isUploaded && uploadedDocument.fileName && <p className="truncate text-xs text-muted-foreground">{uploadedDocument.fileName}</p>}
                      </div>
                      <Badge className={isUploaded ? "bg-[#e8f1e2] text-[#55713e]" : "bg-amber-100 text-amber-800"}>
                        {isUploaded ? "Uploaded" : "Required"}
                      </Badge>
                    </div>
                  )
                })}
              </div>

              <Button type="button" className="w-full bg-[#71855d] hover:bg-[#61744f]" onClick={submitDocuments} disabled={submitting || uploading || missingTypes.length > 0}>
                {submitting ? "Submitting..." : missingTypes.length ? `Upload ${missingTypes.length} more document${missingTypes.length === 1 ? "" : "s"}` : "Submit documents & continue"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
