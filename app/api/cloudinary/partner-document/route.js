import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { PARTNER_DOCUMENT_VERIFICATION_ENABLED } from "@/lib/feature-flags"

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_TYPES = {
  "image/jpeg": { resourceType: "image", extension: "jpg" },
  "image/png": { resourceType: "image", extension: "png" },
  "image/webp": { resourceType: "image", extension: "webp" },
  "application/pdf": { resourceType: "raw", extension: "pdf" },
}

function signCloudinaryParameters(parameters, apiSecret) {
  const payload = Object.entries(parameters)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("&")

  return crypto.createHash("sha1").update(`${payload}${apiSecret}`).digest("hex")
}

async function getAuthenticatedPartner(request, apiKey, projectId) {
  const authorization = request.headers.get("authorization") || ""
  const token = authorization.match(/^Bearer (.+)$/)?.[1]
  if (!token) return { error: "Sign in as a partner to upload documents.", status: 401 }

  const identityResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    },
  )
  if (!identityResponse.ok) return { error: "Your session could not be verified.", status: 401 }
  const identityResult = await identityResponse.json()
  const uid = identityResult.users?.[0]?.localId
  if (!uid) return { error: "Your session could not be verified.", status: 401 }

  const profileResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (!profileResponse.ok) return { error: "Could not verify partner account access.", status: 403 }
  const profileResult = await profileResponse.json()
  const fields = profileResult.fields || {}
  const roles = fields.roles?.arrayValue?.values?.map((value) => value.stringValue) || []
  const isPartner = fields.role?.stringValue === "partner" || roles.includes("partner")
  const isActive = fields.isActive?.booleanValue !== false
  const status = fields.status?.stringValue || ""

  if (!isPartner || !isActive || ["suspended", "blocked"].includes(status)) {
    return { error: "Only active partner accounts can upload verification documents.", status: 403 }
  }

  return { uid, token }
}

export async function POST(request) {
  if (!PARTNER_DOCUMENT_VERIFICATION_ENABLED) {
    return NextResponse.json({ error: "Partner document uploads are temporarily disabled." }, { status: 503 })
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  const firebaseApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

  if (!cloudName || !apiKey || !apiSecret || !firebaseApiKey || !projectId) {
    return NextResponse.json({ error: "Upload service configuration is incomplete." }, { status: 500 })
  }

  try {
    const contentLength = Number(request.headers.get("content-length") || 0)
    if (contentLength > MAX_FILE_SIZE + 1024 * 1024) {
      return NextResponse.json({ error: "Each document must be 10 MB or smaller." }, { status: 413 })
    }

    const partner = await getAuthenticatedPartner(request, firebaseApiKey, projectId)
    if (partner.error) {
      return NextResponse.json({ error: partner.error }, { status: partner.status })
    }

    const incoming = await request.formData()
    const file = incoming.get("file")
    const documentTypeId = incoming.get("documentTypeId")
    const rawSide = incoming.get("side")
    const side = ["front", "back", "left", "right"].includes(rawSide) ? rawSide : ""

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Choose a document file." }, { status: 400 })
    }
    if (typeof documentTypeId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(documentTypeId)) {
      return NextResponse.json({ error: "Choose a valid document type." }, { status: 400 })
    }
    if (documentTypeId !== "selfie") {
      const documentTypeResponse = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/partnerDocumentTypes/${encodeURIComponent(documentTypeId)}`,
        { headers: { Authorization: `Bearer ${partner.token}` }, cache: "no-store" },
      )
      if (!documentTypeResponse.ok) {
        return NextResponse.json({ error: "This document type is no longer available." }, { status: 400 })
      }
      const documentTypeResult = await documentTypeResponse.json()
      if (!documentTypeResult.fields?.name?.stringValue || documentTypeResult.fields?.isActive?.booleanValue === false) {
        return NextResponse.json({ error: "This document type is no longer required." }, { status: 400 })
      }
    }
    const fileType = ALLOWED_TYPES[file.type]
    if (!fileType) {
      return NextResponse.json({ error: "Use a JPG, PNG, WEBP, or PDF document." }, { status: 400 })
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Each document must be 10 MB or smaller." }, { status: 400 })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const folder = `magari-partner-documents/${partner.uid}`
    const publicId = side ? `${documentTypeId}-${side}.${fileType.extension}` : `${documentTypeId}.${fileType.extension}`
    const parameters = {
      access_mode: "authenticated",
      folder,
      overwrite: "true",
      public_id: publicId,
      timestamp: String(timestamp),
      type: "authenticated",
    }
    const signature = signCloudinaryParameters(parameters, apiSecret)
    const cloudinaryForm = new FormData()
    cloudinaryForm.append("file", file)
    cloudinaryForm.append("api_key", apiKey)
    for (const [key, value] of Object.entries(parameters)) {
      cloudinaryForm.append(key, value)
    }
    cloudinaryForm.append("signature", signature)

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${fileType.resourceType}/upload`,
      { method: "POST", body: cloudinaryForm },
    )
    const result = await response.json()

    if (!response.ok || !result.public_id) {
      console.error("[CloudinaryPartnerDocument] Upload rejected:", result.error?.message || response.status)
      return NextResponse.json(
        { error: result.error?.message || "Document upload failed." },
        { status: response.status || 502 },
      )
    }

    return NextResponse.json({
      public_id: result.public_id,
      resource_type: result.resource_type,
      format: result.format,
      type: result.type,
    })
  } catch (error) {
    console.error("[CloudinaryPartnerDocument] Unexpected error:", error)
    return NextResponse.json({ error: "Document upload failed." }, { status: 500 })
  }
}
