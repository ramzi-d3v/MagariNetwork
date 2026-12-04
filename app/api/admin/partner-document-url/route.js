import crypto from "node:crypto"
import { NextResponse } from "next/server"

function signDownloadParameters(parameters, apiSecret) {
  const payload = Object.entries(parameters)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("&")

  return crypto.createHash("sha1").update(`${payload}${apiSecret}`).digest("hex")
}

async function verifyAdmin(request, firebaseApiKey, projectId) {
  const authorization = request.headers.get("authorization") || ""
  const token = authorization.match(/^Bearer (.+)$/)?.[1]
  if (!token) return { error: "Unauthorized.", status: 401 }

  const identityResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    },
  )
  if (!identityResponse.ok) return { error: "Invalid session.", status: 401 }
  const identityResult = await identityResponse.json()
  const uid = identityResult.users?.[0]?.localId
  if (!uid) return { error: "Invalid session.", status: 401 }

  const profileResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (!profileResponse.ok) return { error: "Forbidden.", status: 403 }
  const profileResult = await profileResponse.json()
  const fields = profileResult.fields || {}
  const role = fields.role?.stringValue || ""
  const isAdmin = fields.isAdmin?.booleanValue === true || ["admin", "super_admin"].includes(role)

  if (!isAdmin) return { error: "Admin access required.", status: 403 }
  return { uid }
}

export async function POST(request) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  const firebaseApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

  if (!cloudName || !apiKey || !apiSecret || !firebaseApiKey || !projectId) {
    return NextResponse.json({ error: "Server configuration is incomplete." }, { status: 500 })
  }

  const adminCheck = await verifyAdmin(request, firebaseApiKey, projectId)
  if (adminCheck.error) {
    return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
  }

  try {
    const { publicId, resourceType = "image" } = await request.json()
    if (typeof publicId !== "string" || !publicId.startsWith("magari-partner-documents/")) {
      return NextResponse.json({ error: "Invalid document reference." }, { status: 400 })
    }

    const safeResourceType = resourceType === "raw" ? "raw" : "image"
    const timestamp = String(Math.floor(Date.now() / 1000))
    const params = {
      public_id: publicId,
      timestamp,
      type: "authenticated",
    }
    const signature = signDownloadParameters(params, apiSecret)
    const downloadUrl =
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${safeResourceType}/download` +
      `?public_id=${encodeURIComponent(publicId)}&type=authenticated&timestamp=${timestamp}&api_key=${encodeURIComponent(apiKey)}&signature=${signature}`

    const assetResponse = await fetch(downloadUrl, { cache: "no-store" })
    if (!assetResponse.ok) {
      return NextResponse.json({ error: "Could not load asset from Cloudinary." }, { status: 502 })
    }

    const contentType = assetResponse.headers.get("content-type") || "image/jpeg"
    const buffer = Buffer.from(await assetResponse.arrayBuffer())
    const dataUrl = `data:${contentType};base64,${buffer.toString("base64")}`

    return NextResponse.json({ url: dataUrl, contentType })
  } catch {
    return NextResponse.json({ error: "Could not load document." }, { status: 400 })
  }
}
