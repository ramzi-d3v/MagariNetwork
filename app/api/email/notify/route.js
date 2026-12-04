import { NextResponse } from "next/server"
import { formatTSh } from "@/lib/currency"
import { PARTNER_COMMISSION_PERCENT } from "@/lib/car-pricing"
import {
  buildInvoiceOrReceiptEmailHtml,
  buildNotificationEmailHtml,
  sendResendEmail,
} from "@/lib/email/resend"

async function verifyCaller(request) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const authorization = request.headers.get("authorization") || ""
  const token = authorization.match(/^Bearer (.+)$/)?.[1]
  if (!token || !apiKey || !projectId) return null

  const identityResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    },
  )
  if (!identityResponse.ok) return null
  const identityResult = await identityResponse.json()
  const user = identityResult.users?.[0]
  if (!user?.localId) return null

  let isAdmin = false
  try {
    const profileResponse = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(user.localId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (profileResponse.ok) {
      const profile = await profileResponse.json()
      const fields = profile.fields || {}
      const role = fields.role?.stringValue || ""
      isAdmin = fields.isAdmin?.booleanValue === true || ["admin", "super_admin"].includes(role)
    }
  } catch {
    isAdmin = false
  }

  return { uid: user.localId, email: user.email || "", isAdmin }
}

const ADMIN_ONLY_TYPES = new Set([
  "payment_paid",
  "booking_status",
  "kyc_reviewed",
  "car_reviewed",
  "rental_reminder",
])

export async function POST(request) {
  const caller = await verifyCaller(request)
  if (!caller) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { type } = body || {}
    if (!type) {
      return NextResponse.json({ error: "Missing notification type." }, { status: 400 })
    }
    if (ADMIN_ONLY_TYPES.has(type) && !caller.isAdmin) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 })
    }

    const origin = request.headers.get("origin") || ""
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || ""
    const results = []

    switch (type) {
      case "welcome": {
        const isPartner = body.role === "partner"
        const email = body.email || caller.email
        const name = body.displayName || "there"
        results.push(
          await sendResendEmail({
            to: email,
            subject: isPartner
              ? "Welcome to Magari Partner — List your car"
              : "Welcome to Magari Network",
            html: buildNotificationEmailHtml({
              badge: isPartner ? "Partner Account" : "Welcome",
              title: isPartner
                ? `Welcome aboard, ${name}`
                : `Welcome to Magari Network, ${name}`,
              message: isPartner
                ? "Your partner account is ready. You can save car listings as drafts now and complete KYC verification when you are ready to send proposals for approval."
                : "Your account is ready. Browse verified cars, compare daily rates, and book your next trip in minutes.",
              ctaLabel: isPartner ? "Open Partner Dashboard" : "Explore Cars",
              ctaUrl: origin ? `${origin}${isPartner ? "/partner" : "/Explore"}` : "",
            }),
          }),
        )
        break
      }

      case "booking_created": {
        const rental = body.rental || {}
        const car = body.car || {}
        if (rental.userEmail) {
          results.push(
            await sendResendEmail({
              to: rental.userEmail,
              subject: `Rental Invoice INV-${String(rental.id || "").slice(0, 8).toUpperCase()} — ${rental.carBrand || "Magari Network"}`,
              html: buildInvoiceOrReceiptEmailHtml(rental, { origin, isReceipt: false }),
            }),
          )
        }
        if (car.ownerEmail) {
          const total = Number(rental.totalCost || 0)
          const partnerPayout = total * ((100 - PARTNER_COMMISSION_PERCENT) / 100)
          results.push(
            await sendResendEmail({
              to: car.ownerEmail,
              subject: `New rental request for your ${rental.carBrand || "vehicle"}`,
              html: buildNotificationEmailHtml({
                badge: "Partner Booking",
                title: "Your vehicle has a new rental request",
                message: `${rental.userName || "A customer"} requested ${rental.carBrand || "your vehicle"} from ${rental.startDate || "—"} to ${rental.endDate || "—"}.`,
                details: [
                  { label: "Rental period", value: `${rental.startDate || "—"} → ${rental.endDate || "—"}` },
                  { label: "Total booking", value: formatTSh(total) },
                  { label: `Your net payout (${100 - PARTNER_COMMISSION_PERCENT}%)`, value: formatTSh(partnerPayout) },
                ],
                ctaLabel: "Open Partner Dashboard",
                ctaUrl: origin ? `${origin}/partner` : "",
              }),
            }),
          )
        }
        if (adminEmail) {
          results.push(
            await sendResendEmail({
              to: adminEmail,
              subject: `New rental request: ${rental.carBrand || "Vehicle"} (${rental.userName || "Customer"})`,
              html: buildNotificationEmailHtml({
                badge: "Admin Alert",
                title: "New rental request submitted",
                message: `${rental.userName || "Customer"} requested ${rental.carBrand || "a car"}.`,
                details: [
                  { label: "Client", value: rental.userName || rental.userEmail || "—" },
                  { label: "Dates", value: `${rental.startDate || "—"} → ${rental.endDate || "—"}` },
                  { label: "Total due", value: formatTSh(rental.totalCost) },
                ],
                ctaLabel: "Review in Admin",
                ctaUrl: origin ? `${origin}/admin/bookings` : "",
              }),
            }),
          )
        }
        break
      }

      case "payment_paid": {
        const rental = body.rental || {}
        if (rental.userEmail) {
          results.push(
            await sendResendEmail({
              to: rental.userEmail,
              subject: `Payment Receipt INV-${String(rental.id || "").slice(0, 8).toUpperCase()} — Paid`,
              html: buildInvoiceOrReceiptEmailHtml(rental, { origin, isReceipt: true }),
            }),
          )
        }
        break
      }

      case "booking_status": {
        const rental = body.rental || {}
        const status = body.status || rental.status || "updated"
        if (rental.userEmail) {
          const isReturned = status === "completed"
          const statusTitleMap = {
            active: "Your rental is now active",
            completed: "Thank you for returning the car!",
            cancelled: "Your rental has been cancelled",
            refunded: "Your rental payment has been refunded",
          }
          const statusMessageMap = {
            completed: `Thank you for returning ${rental.carBrand || "the car"} (${rental.startDate || "—"} → ${rental.endDate || "—"}). We appreciate you choosing Magari Network, and you are always welcome back for your next trip!`,
          }
          results.push(
            await sendResendEmail({
              to: rental.userEmail,
              subject: `${statusTitleMap[status] || "Rental update"} — ${rental.carBrand || "Magari Network"}`,
              html: buildNotificationEmailHtml({
                badge: isReturned ? "Car Returned" : `Status: ${status}`,
                title: statusTitleMap[status] || "Rental status updated",
                message: statusMessageMap[status] || `Your booking for ${rental.carBrand || "your vehicle"} (${rental.startDate || "—"} → ${rental.endDate || "—"}) is now ${status}.`,
                details: [
                  { label: "Vehicle", value: rental.carBrand || "—" },
                  { label: "Rental period", value: `${rental.startDate || "—"} → ${rental.endDate || "—"}` },
                  { label: "Total", value: formatTSh(rental.totalCost) },
                ],
                ctaLabel: isReturned ? "Book Your Next Ride" : "View My Account",
                ctaUrl: origin ? `${origin}${isReturned ? "/Explore" : "/account"}` : "",
              }),
            }),
          )
        }
        break
      }

      case "rental_reminder": {
        const rental = body.rental || {}
        const kind = body.kind === "overdue" ? "overdue" : "ending_soon"
        const days = Number(body.days) || 0
        if (rental.userEmail) {
          results.push(
            await sendResendEmail({
              to: rental.userEmail,
              subject:
                kind === "overdue"
                  ? `Overdue rental notice — ${rental.carBrand || "Magari Network"}`
                  : `Reminder: Rental ending soon — ${rental.carBrand || "Magari Network"}`,
              html: buildNotificationEmailHtml({
                badge: kind === "overdue" ? "Overdue Notice" : "Return Reminder",
                tone: kind === "overdue" ? "danger" : "warning",
                title:
                  kind === "overdue"
                    ? `Your rental is overdue by ${days} day${days === 1 ? "" : "s"}`
                    : days === 0
                      ? "Your rental ends today"
                      : `Your rental ends in ${days} day${days === 1 ? "" : "s"}`,
                message:
                  kind === "overdue"
                    ? `Your return date (${rental.endDate || "—"}) for ${rental.carBrand || "the vehicle"} has passed. Please return the vehicle or contact our team to extend.`
                    : `This is a friendly reminder that your rental for ${rental.carBrand || "the vehicle"} ends on ${rental.endDate || "—"}.`,
                details: [
                  { label: "Vehicle", value: rental.carBrand || "—" },
                  { label: "Return date", value: rental.endDate || "—" },
                  { label: "Payment status", value: rental.paymentStatus || "unpaid" },
                ],
                ctaLabel: "View Rental Details",
                ctaUrl: origin ? `${origin}/account` : "",
              }),
            }),
          )
        }
        break
      }

      case "kyc_submitted": {
        const partnerEmail = body.partnerEmail || caller.email
        const partnerName = body.partnerName || "Partner"
        if (partnerEmail) {
          results.push(
            await sendResendEmail({
              to: partnerEmail,
              subject: "KYC verification submitted — Magari Partner",
              html: buildNotificationEmailHtml({
                badge: "KYC Submitted",
                title: "We received your verification",
                message: `Thanks ${partnerName}. Our admin team will review your submitted ID (${body.documentType || "Document"}) and live facial captures shortly.`,
                ctaLabel: "Open Partner Dashboard",
                ctaUrl: origin ? `${origin}/partner` : "",
              }),
            }),
          )
        }
        if (adminEmail) {
          results.push(
            await sendResendEmail({
              to: adminEmail,
              subject: `New partner KYC submission: ${partnerName}`,
              html: buildNotificationEmailHtml({
                badge: "KYC Review Needed",
                title: "Partner KYC awaiting approval",
                message: `${partnerName} (${partnerEmail || caller.uid}) submitted ${body.documentType || "identity documents"} and 3 facial captures for review.`,
                ctaLabel: "Review KYC in Admin",
                ctaUrl: origin ? `${origin}/admin/clients?tab=kyc` : "",
              }),
            }),
          )
        }
        break
      }

      case "kyc_reviewed": {
        const approved = body.status === "approved"
        if (body.partnerEmail) {
          results.push(
            await sendResendEmail({
              to: body.partnerEmail,
              subject: approved
                ? "Your Magari Partner KYC is approved"
                : "Action needed: Partner KYC declined",
              html: buildNotificationEmailHtml({
                badge: approved ? "KYC Approved" : "KYC Declined",
                title: approved
                  ? "Your partner verification is approved"
                  : "Your KYC verification was declined",
                message: approved
                  ? "You can now send your draft car listings for admin approval and start earning."
                  : body.reviewNote
                    ? `Reason: ${body.reviewNote}. Please update your documents and retake your KYC check.`
                    : "Please review your documents and retake your KYC verification.",
                ctaLabel: approved ? "Send Car Proposal" : "Retake KYC",
                ctaUrl: origin ? `${origin}${approved ? "/partner" : "/partner?kyc=1"}` : "",
              }),
            }),
          )
        }
        break
      }

      case "car_submitted": {
        if (adminEmail) {
          results.push(
            await sendResendEmail({
              to: adminEmail,
              subject: `New partner car proposal: ${body.carTitle || "Vehicle"}`,
              html: buildNotificationEmailHtml({
                badge: "Car Proposal",
                title: "Partner submitted a car for approval",
                message: `${body.ownerName || "A partner"} submitted ${body.carTitle || "a vehicle"} for review.`,
                ctaLabel: "Review Partner Listings",
                ctaUrl: origin ? `${origin}/admin/cars` : "",
              }),
            }),
          )
        }
        break
      }

      case "car_reviewed": {
        const approved = body.status === "approved"
        if (body.ownerEmail) {
          results.push(
            await sendResendEmail({
              to: body.ownerEmail,
              subject: approved
                ? `Your car is live: ${body.carTitle || "Magari Partner"}`
                : `Car listing needs updates: ${body.carTitle || "Magari Partner"}`,
              html: buildNotificationEmailHtml({
                badge: approved ? "Listing Live" : "Listing Rejected",
                title: approved
                  ? `${body.carTitle || "Your car"} is now published`
                  : `${body.carTitle || "Your car"} was not approved`,
                message: approved
                  ? "Your vehicle is now live on Magari Network and ready for renters to book."
                  : body.rejectionReason
                    ? `Admin feedback: ${body.rejectionReason}`
                    : "Please update your listing details and resubmit for approval.",
                ctaLabel: "View Partner Listings",
                ctaUrl: origin ? `${origin}/partner` : "",
              }),
            }),
          )
        }
        break
      }

      default:
        return NextResponse.json({ error: "Unknown notification type." }, { status: 400 })
    }

    const failed = results.filter((item) => !item?.ok)
    if (results.length > 0 && failed.length === results.length) {
      return NextResponse.json(
        { ok: false, error: failed[0]?.error || "Email delivery failed.", results },
        { status: 502 },
      )
    }

    return NextResponse.json({
      ok: true,
      partialError: failed.length ? failed[0]?.error : undefined,
      results,
    })
  } catch (error) {
    console.error("[EmailNotify] Unexpected error:", error)
    return NextResponse.json({ error: "Failed to process notification." }, { status: 500 })
  }
}
