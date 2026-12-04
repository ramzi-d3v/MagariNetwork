"use client"

import { auth } from "@/firebase/firebaseInit"

/**
 * Fires a non-blocking notification request to /api/email/notify.
 */
export async function sendEmailNotification(payload) {
  try {
    const token = await auth?.currentUser?.getIdToken?.().catch(() => null)
    const headers = { "Content-Type": "application/json" }
    if (token) headers.Authorization = `Bearer ${token}`

    const response = await fetch("/api/email/notify", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || data.ok === false) {
      const errorMessage = data.error || `Email request failed (${response.status}).`
      console.error("[EmailNotification] Failed:", errorMessage, data.results || data)
      return { ok: false, error: errorMessage, results: data.results }
    }
    return data
  } catch (error) {
    console.error("[EmailNotification] Network error:", error)
    return { ok: false, error: error.message }
  }
}
