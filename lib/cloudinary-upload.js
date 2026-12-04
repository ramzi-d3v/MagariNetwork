const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024

/**
 * Validates an image file and uploads it through the server Cloudinary endpoint.
 */
export async function uploadImageToCloudinary(file, { folder = "magari-cars" } = {}) {
  if (!file) {
    throw new Error("Choose an image file to upload.")
  }
  if (!file.type?.startsWith("image/")) {
    throw new Error("Choose image files only.")
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Each image must be 10 MB or smaller.")
  }

  const body = new FormData()
  body.append("file", file)
  body.append("folder", folder)

  const response = await fetch("/api/cloudinary/upload", {
    method: "POST",
    body,
  })
  const result = await response.json()

  if (!response.ok || !result.secure_url) {
    throw new Error(result.error || "Cloudinary upload failed.")
  }

  return result
}
