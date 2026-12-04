"use client"

import { useEffect, useMemo, useState } from "react"
import { format } from "date-fns"
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore"
import { CalendarIcon, Check, CheckCircle2, Clock, FileText, Loader2, Upload, X } from "lucide-react"
import { auth, db } from "@/firebase/firebaseInit"
import { sendEmailNotification } from "@/lib/email/client"
import DocumentNumberOtpInput, { getDocumentNumberLength, requiresBackSide } from "@/components/DocumentNumberOtpInput"
import FacialLivenessCapture from "@/components/FacialLivenessCapture"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024
const ALLOWED_DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"]
const ACCEPTED_FILE_EXTENSIONS = ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"

function hasUploadedSide(documentEntry, side) {
  if (!documentEntry) return false
  if (side === "front") {
    return Boolean(documentEntry.front?.cloudinaryPublicId || documentEntry.cloudinaryPublicId)
  }
  return Boolean(documentEntry.back?.cloudinaryPublicId)
}

function isDocumentTypeComplete(documentType, documentEntry) {
  if (!hasUploadedSide(documentEntry, "front")) return false
  if (requiresBackSide(documentType) && !hasUploadedSide(documentEntry, "back")) return false
  return true
}

function DocumentDropzone({
  id,
  title,
  promptLabel,
  file,
  uploadedFileName,
  isUploaded,
  disabled,
  onSelectFile,
}) {
  const [isDragging, setIsDragging] = useState(false)

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium leading-none">{title}</p>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          if (disabled) return
          const droppedFile = event.dataTransfer.files?.[0]
          if (droppedFile) onSelectFile(droppedFile)
        }}
        className={`relative rounded-xl border border-dashed transition-colors ${
          isDragging
            ? "border-[#71855d] bg-[#eef3e9]/60"
            : file
              ? "border-[#71855d]/50 bg-[#f8faf7]"
              : "border-border bg-white hover:border-[#71855d]/60 hover:bg-[#f8faf7]/70"
        } ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        <label
          htmlFor={id}
          className="flex cursor-pointer flex-col items-center justify-center px-5 py-7 text-center"
        >
          <input
            id={id}
            type="file"
            accept={ACCEPTED_FILE_EXTENSIONS}
            className="sr-only"
            onChange={(event) => {
              onSelectFile(event.target.files?.[0] || null)
              event.target.value = ""
            }}
            disabled={disabled}
          />

          {file ? (
            <div className="flex w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2.5 text-left shadow-xs">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#eef3e9] text-[#55713e]">
                  <FileText className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB · Ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={`Clear ${title.toLowerCase()}`}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onSelectFile(null)
                }}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : isUploaded ? (
            <>
              <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
                <CheckCircle2 className="size-5" />
              </div>
              <p className="max-w-full truncate text-sm font-medium text-foreground">
                {uploadedFileName || `${title} uploaded`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Drop a new file or <span className="font-medium text-[#55713e]">click to replace</span>
              </p>
            </>
          ) : (
            <>
              <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                <Upload className="size-4" />
              </div>
              <p className="text-sm font-medium text-foreground">
                Drop {promptLabel} here, or{" "}
                <span className="text-[#55713e] underline-offset-4 hover:underline">browse</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                JPG, PNG, WEBP, or PDF · Up to 10 MB
              </p>
            </>
          )}
        </label>
      </div>
    </div>
  )
}

export default function PartnerVerificationGate({ uid, children = null, onSubmitted, onBack }) {
  const [documentTypes, setDocumentTypes] = useState([])
  const [verification, setVerification] = useState(null)
  const [typesLoading, setTypesLoading] = useState(true)
  const [verificationLoading, setVerificationLoading] = useState(true)
  const [selectedTypeId, setSelectedTypeId] = useState("")
  const [documentHolderName, setDocumentHolderName] = useState("")
  const [documentNumber, setDocumentNumber] = useState("")
  const [phoneNumber, setPhoneNumber] = useState("")
  const [dateOfBirth, setDateOfBirth] = useState(undefined)
  const [dobOpen, setDobOpen] = useState(false)
  const [frontFile, setFrontFile] = useState(null)
  const [backFile, setBackFile] = useState(null)
  const [step, setStep] = useState(1)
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
  const uploadedTypes = requiredTypes.filter((documentType) => isDocumentTypeComplete(documentType, documents[documentType.id]))
  const isApproved = verification?.status === "approved"
  const isPendingReview = verification?.status === "submitted"
  const isRejected = verification?.status === "rejected"
  const selectedType = requiredTypes.find((documentType) => documentType.id === selectedTypeId)
  const expectedDocLength = getDocumentNumberLength(selectedType)
  const needsBack = requiresBackSide(selectedType)

  useEffect(() => {
    if (!requiredTypes.some((documentType) => documentType.id === selectedTypeId)) {
      setSelectedTypeId(uploadedTypes[0]?.id || requiredTypes[0]?.id || "")
    }
  }, [requiredTypes, uploadedTypes, selectedTypeId])

  useEffect(() => {
    const existing = documents[selectedTypeId]
    setDocumentHolderName(existing?.documentHolderName || "")
    setDocumentNumber(existing?.documentNumber || "")
    const savedPhone = existing?.phoneNumber || ""
    setPhoneNumber(savedPhone.replace(/^\+?255/, "").replace(/\D/g, ""))
    if (existing?.dateOfBirth) {
      const parsed = new Date(`${existing.dateOfBirth}T00:00:00`)
      setDateOfBirth(Number.isNaN(parsed.getTime()) ? undefined : parsed)
    } else {
      setDateOfBirth(undefined)
    }
  }, [selectedTypeId, verification])

  const uploadSingleSide = async (token, file, side) => {
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      throw new Error("Use a JPG, PNG, WEBP, or PDF document.")
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      throw new Error("Each document must be 10 MB or smaller.")
    }

    const body = new FormData()
    body.append("file", file)
    body.append("documentTypeId", selectedType.id)
    body.append("side", side)

    const response = await fetch("/api/cloudinary/partner-document", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    })
    const result = await response.json()
    if (!response.ok || !result.public_id) {
      throw new Error(result.error || "Document upload failed.")
    }

    return {
      fileName: file.name,
      resourceType: result.resource_type,
      format: result.format,
      cloudinaryType: result.type,
      cloudinaryPublicId: result.public_id,
    }
  }

  const validateFile = (file) => {
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      return "Use a JPG, PNG, WEBP, or PDF document."
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      return "Each document must be 10 MB or smaller."
    }
    return ""
  }

  const handleContinue = () => {
    const cleanHolderName = documentHolderName.trim()
    const cleanDocNumber = documentNumber.trim()
    const cleanPhoneDigits = phoneNumber.replace(/\D/g, "")
    const existing = documents[selectedTypeId] || {}
    const hasFront = Boolean(frontFile || hasUploadedSide(existing, "front"))
    const hasBack = !needsBack || Boolean(backFile || hasUploadedSide(existing, "back"))

    if (!selectedType) {
      setError("Choose a document type.")
      return
    }
    if (!cleanHolderName || !cleanDocNumber || !cleanPhoneDigits || !dateOfBirth) {
      setError("Enter your name, document number, phone number, and date of birth.")
      return
    }
    if (cleanDocNumber.length < expectedDocLength) {
      setError(`Enter all ${expectedDocLength} characters for your ${selectedType.name.toLowerCase()} number.`)
      return
    }
    if (!hasFront || !hasBack) {
      setError(needsBack ? "Select both the front and back of your document." : "Select your document to continue.")
      return
    }
    if (frontFile) {
      const frontError = validateFile(frontFile)
      if (frontError) {
        setError(frontError)
        return
      }
    }
    if (needsBack && backFile) {
      const backError = validateFile(backFile)
      if (backError) {
        setError(backError)
        return
      }
    }

    setError("")
    setStep(2)
  }

  const handleFacialComplete = async (capturedImage) => {
    if (!capturedImage?.blob || !db || !auth?.currentUser || !selectedType) {
      setError("Sign in again before completing verification.")
      return
    }

    setSubmitting(true)
    setError("")
    try {
      const token = await auth.currentUser.getIdToken()
      const existing = documents[selectedTypeId] || {}

      const frontData = frontFile
        ? await uploadSingleSide(token, frontFile, "front")
        : existing.front || {
            fileName: existing.fileName,
            resourceType: existing.resourceType,
            format: existing.format,
            cloudinaryType: existing.cloudinaryType,
            cloudinaryPublicId: existing.cloudinaryPublicId,
          }
      const backData = needsBack
        ? (backFile ? await uploadSingleSide(token, backFile, "back") : existing.back)
        : null

      const uploadSelfiePose = async (blob, side) => {
        if (!blob) {
          throw new Error(`Missing ${side} facial capture. Please retake the facial check.`)
        }
        const body = new FormData()
        body.append("file", blob, `partner-selfie-${side}.jpg`)
        body.append("documentTypeId", "selfie")
        body.append("side", side)

        const response = await fetch("/api/cloudinary/partner-document", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
        })
        const result = await response.json()
        if (!response.ok || !result.public_id) {
          throw new Error(result.error || "Facial photo upload failed.")
        }
        return {
          resourceType: result.resource_type,
          format: result.format,
          cloudinaryType: result.type,
          cloudinaryPublicId: result.public_id,
        }
      }

      const [selfieFront, selfieLeft, selfieRight] = await Promise.all([
        uploadSelfiePose(capturedImage.captures?.front?.blob || capturedImage.blob, "front"),
        uploadSelfiePose(capturedImage.captures?.left?.blob, "left"),
        uploadSelfiePose(capturedImage.captures?.right?.blob, "right"),
      ])

      const nextEntry = {
        typeId: selectedType.id,
        typeName: selectedType.name,
        documentHolderName: documentHolderName.trim(),
        documentNumber: documentNumber.trim(),
        phoneNumber: `+255${phoneNumber.replace(/\D/g, "")}`,
        dateOfBirth: format(dateOfBirth, "yyyy-MM-dd"),
        fileName: frontData.fileName,
        cloudinaryPublicId: frontData.cloudinaryPublicId,
        front: frontData,
        ...(backData ? { back: backData } : {}),
      }

      const nextDocuments = {
        ...documents,
        [selectedType.id]: nextEntry,
        _selfie: {
          ...selfieFront,
          front: selfieFront,
          left: selfieLeft,
          right: selfieRight,
          capturedAt: capturedImage.metadata?.capturedAt || new Date().toISOString(),
          completedSteps: capturedImage.metadata?.completedSteps || [],
        },
      }

      await setDoc(doc(db, "partnerVerifications", uid), {
        ownerId: uid,
        documents: nextDocuments,
        status: "submitted",
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true })

      setVerification((current) => ({ ...current, ownerId: uid, documents: nextDocuments, status: "submitted" }))
      setFrontFile(null)
      setBackFile(null)
      void sendEmailNotification({
        type: "kyc_submitted",
        partnerEmail: auth.currentUser?.email || "",
        partnerName: documentHolderName.trim() || auth.currentUser?.displayName || "Partner",
        documentType: selectedType?.name || "Document",
      })
      toast.success("Verification submitted for admin review")
      onSubmitted?.()
    } catch (facialError) {
      console.error("[PartnerVerification] Submission failed:", facialError)
      setError(facialError.message || "Could not submit your verification. Please try again.")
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

  if (isApproved) return children

  if (isPendingReview) {
    const submittedDoc = Object.entries(documents).find(([key]) => key !== "_selfie")?.[1]
    return (
      <div className="mx-auto max-w-xl px-4 py-14 md:px-8">
        <div className="space-y-6 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
            <Clock className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">Verification under review</h1>
            <p className="text-sm text-muted-foreground">
              Your identity document and live photo have been submitted. An administrator will review your verification shortly.
            </p>
          </div>
          {submittedDoc && (
            <div className="space-y-3 border-t pt-5 text-left text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Document type</span>
                <span className="font-medium">{submittedDoc.typeName || "Identity document"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Name on document</span>
                <span className="font-medium">{submittedDoc.documentHolderName || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  Pending admin review
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  const existingSelected = documents[selectedTypeId]
  const canContinue = Boolean(
    selectedType &&
    documentHolderName.trim() &&
    documentNumber.trim().length >= expectedDocLength &&
    phoneNumber.replace(/\D/g, "") &&
    dateOfBirth &&
    (frontFile || hasUploadedSide(existingSelected, "front")) &&
    (!needsBack || backFile || hasUploadedSide(existingSelected, "back")),
  )

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <div className="space-y-8">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Back to my listings
          </button>
        )}
        {/* Journey pin-point stepper */}
        <nav aria-label="Verification steps" className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                step > 1
                  ? "bg-[#71855d] text-white"
                  : "bg-[#71855d] text-white ring-4 ring-[#eef3e9]"
              }`}
            >
              {step > 1 ? <Check className="size-3.5" /> : "1"}
            </span>
            <span className={`text-sm font-medium ${step === 1 ? "text-foreground" : "text-muted-foreground"}`}>
              Identity document
            </span>
          </div>

          <div className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-border">
            <div
              className={`h-full rounded-full bg-[#71855d] transition-all duration-700 ease-out ${
                step > 1 ? "w-full" : "w-0"
              }`}
            />
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                step === 2
                  ? "bg-[#71855d] text-white ring-4 ring-[#eef3e9]"
                  : "border border-border bg-background text-muted-foreground"
              }`}
            >
              2
            </span>
            <span className={`text-sm font-medium ${step === 2 ? "text-foreground" : "text-muted-foreground"}`}>
              Facial verification
            </span>
          </div>
        </nav>

        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {step === 1 ? "Verify your partner account" : "Quick camera check"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {step === 1
              ? "Select and upload one of the accepted identity documents below to continue. Documents are stored as authenticated Cloudinary assets."
              : "Match your live photo with your submitted ID. All face detection runs locally in your browser."}
          </p>
        </div>

        <div className="space-y-5">
          {isRejected && step === 1 && (
            <Alert variant="destructive">
              <AlertDescription>
                {verification?.reviewNote
                  ? `Verification declined: ${verification.reviewNote}`
                  : "Your previous verification was declined. Please review your details and resubmit."}
              </AlertDescription>
            </Alert>
          )}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          {step === 2 ? (
            <FacialLivenessCapture
              onCapture={handleFacialComplete}
              onCancel={() => {
                setError("")
                setStep(1)
              }}
              submitting={submitting}
              submitLabel="Submit verification"
            />
          ) : requiredTypes.length === 0 ? (
            <Alert>
              <AlertDescription>
                Partner document requirements have not been configured. Please contact an administrator before continuing.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
                <div className="space-y-2">
                  <Label htmlFor="verification-document-type">Document type</Label>
                  <Select
                    value={selectedTypeId}
                    onValueChange={(typeId) => {
                      setSelectedTypeId(typeId)
                      setFrontFile(null)
                      setBackFile(null)
                    }}
                  >
                    <SelectTrigger id="verification-document-type" className="w-full"><SelectValue placeholder="Choose a document type" /></SelectTrigger>
                    <SelectContent>
                      {requiredTypes.map((documentType) => (
                        <SelectItem key={documentType.id} value={documentType.id}>
                          {documentType.name}{isDocumentTypeComplete(documentType, documents[documentType.id]) ? " (uploaded)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="max-w-sm space-y-2">
                  <Label htmlFor="verification-document-name">Name on {selectedType?.name?.toLowerCase() || "document"}</Label>
                  <Input
                    id="verification-document-name"
                    value={documentHolderName}
                    onChange={(event) => {
                      setDocumentHolderName(event.target.value)
                      setError("")
                    }}
                    placeholder={`Full name on ${selectedType?.name?.toLowerCase() || "ID"}`}
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className={needsBack ? "grid gap-4 sm:grid-cols-2" : ""}>
                <DocumentDropzone
                  id="verification-file-front"
                  title={needsBack ? "Front side" : "Document"}
                  promptLabel={needsBack ? `front of ${selectedType?.name?.toLowerCase() || "document"}` : `${selectedType?.name?.toLowerCase() || "document"}`}
                  file={frontFile}
                  uploadedFileName={existingSelected?.front?.fileName || existingSelected?.fileName}
                  isUploaded={hasUploadedSide(existingSelected, "front")}
                  disabled={submitting}
                  onSelectFile={(file) => {
                    setFrontFile(file)
                    setError("")
                  }}
                />

                {needsBack && (
                  <DocumentDropzone
                    id="verification-file-back"
                    title="Back side"
                    promptLabel={`back of ${selectedType?.name?.toLowerCase() || "document"}`}
                    file={backFile}
                    uploadedFileName={existingSelected?.back?.fileName}
                    isUploaded={hasUploadedSide(existingSelected, "back")}
                    disabled={submitting}
                    onSelectFile={(file) => {
                      setBackFile(file)
                      setError("")
                    }}
                  />
                )}
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="verification-document-number">{selectedType?.name || "Document"} number</Label>
                  <DocumentNumberOtpInput
                    id="verification-document-number"
                    length={expectedDocLength}
                    label={`${selectedType?.name || "Document"} number`}
                    value={documentNumber}
                    onChange={(nextValue) => {
                      setDocumentNumber(nextValue)
                      setError("")
                    }}
                    disabled={submitting}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="verification-phone">Phone number</Label>
                    <div className="flex h-9 w-full items-center overflow-hidden rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                      <span className="flex h-full shrink-0 items-center gap-1.5 border-r bg-muted/40 px-2.5 text-sm font-medium text-foreground select-none">
                        <span aria-hidden="true">🇹🇿</span>
                        <span>+255</span>
                      </span>
                      <input
                        id="verification-phone"
                        type="tel"
                        inputMode="numeric"
                        value={phoneNumber}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/\D/g, "").replace(/^255/, "")
                          setPhoneNumber(digits)
                          setError("")
                        }}
                        disabled={submitting}
                        className="h-full w-full min-w-0 bg-transparent px-3 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="verification-dob">Date of birth</Label>
                    <Popover open={dobOpen} onOpenChange={setDobOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          id="verification-dob"
                          type="button"
                          variant="outline"
                          disabled={submitting}
                          className={`w-full justify-start text-left font-normal ${!dateOfBirth ? "text-muted-foreground" : ""}`}
                        >
                          <CalendarIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
                          {dateOfBirth ? format(dateOfBirth, "PPP") : "Select date of birth"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={dateOfBirth}
                          onSelect={(date) => {
                            setDateOfBirth(date)
                            setError("")
                            if (date) setDobOpen(false)
                          }}
                          captionLayout="dropdown"
                          startMonth={new Date(1920, 0)}
                          endMonth={new Date()}
                          defaultMonth={dateOfBirth || new Date(1995, 0)}
                          disabled={{ after: new Date() }}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>

              <Button type="button" className="w-full bg-[#71855d] hover:bg-[#61744f]" onClick={handleContinue} disabled={submitting || !canContinue}>
                {submitting ? "Uploading..." : "Continue"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
