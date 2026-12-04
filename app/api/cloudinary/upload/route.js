import crypto from "node:crypto"
import { NextResponse } from "next/server"

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_FOLDERS = new Set(["magari-cars", "magari-avatars"])

export async function POST(request) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Cloudinary server credentials are not configured." },
      { status: 500 },
    )
  }

  try {
    const incoming = await request.formData()
    const file = incoming.get("file")

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 })
    }
    if (!file.type?.startsWith("image/")) {
      return NextResponse.json({ error: "Choose image files only." }, { status: 400 })
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Each image must be 10 MB or smaller." }, { status: 400 })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const requestedFolder = incoming.get("folder")
    const folder = typeof requestedFolder === "string" && ALLOWED_FOLDERS.has(requestedFolder)
      ? requestedFolder
      : "magari-cars"
    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`
    const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex")

    const cloudinaryForm = new FormData()
    cloudinaryForm.append("file", file)
    cloudinaryForm.append("api_key", apiKey)
    cloudinaryForm.append("timestamp", String(timestamp))
    cloudinaryForm.append("folder", folder)
    cloudinaryForm.append("signature", signature)

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: "POST", body: cloudinaryForm },
    )
    const result = await response.json()

    if (!response.ok || !result.secure_url) {
      return NextResponse.json(
        { error: result.error?.message || "Cloudinary upload failed." },
        { status: response.status || 502 },
      )
    }

    return NextResponse.json({
      secure_url: result.secure_url,
      public_id: result.public_id,
    })
  } catch (error) {
    console.error("[CloudinaryUpload] Unexpected error:", error)
    return NextResponse.json({ error: "Image upload failed." }, { status: 500 })
  }
}
