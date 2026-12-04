import { formatTSh } from "@/lib/currency"

const RESEND_API_URL = "https://api.resend.com/emails"

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export async function sendResendEmail({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL || "Magari Network <onboarding@resend.dev>"

  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." }
  }
  const recipients = (Array.isArray(to) ? to : [to]).filter((item) => typeof item === "string" && item.includes("@"))
  if (!recipients.length) {
    return { ok: false, error: "No valid recipient email." }
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: recipients,
      subject,
      html,
    }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    console.error("[Resend] Email send failed:", response.status, data)
    return { ok: false, error: data.message || "Resend request failed." }
  }
  return { ok: true, id: data.id }
}

export function buildNotificationEmailHtml({
  badge = "Notification",
  tone = "default",
  title,
  message,
  details = [],
  ctaLabel,
  ctaUrl,
}) {
  const toneStyles = {
    danger: {
      badgeBg: "#fef2f2",
      badgeText: "#b91c1c",
      badgeBorder: "1px solid #fecaca",
      ctaBg: "#dc2626",
    },
    warning: {
      badgeBg: "#fefce8",
      badgeText: "#a16207",
      badgeBorder: "1px solid #fde047",
      ctaBg: "#d97706",
    },
    default: {
      badgeBg: "#eef3e9",
      badgeText: "#55713e",
      badgeBorder: "none",
      ctaBg: "#71855d",
    },
  }[tone] || {
    badgeBg: "#eef3e9",
    badgeText: "#55713e",
    badgeBorder: "none",
    ctaBg: "#71855d",
  }
  const detailRows = details
    .filter((item) => item && item.label && item.value !== undefined && item.value !== "")
    .map(
      (item) => `
        <tr>
          <td style="padding:8px 0;color:#6b7068;font-size:13px;border-bottom:1px solid #eceee9;">${escapeHtml(item.label)}</td>
          <td style="padding:8px 0;color:#111310;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #eceee9;">${escapeHtml(item.value)}</td>
        </tr>`,
    )
    .join("")

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#f8faf7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111310;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eceee9;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="padding:28px 28px 18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td>
                <span style="display:inline-block;width:34px;height:34px;line-height:34px;text-align:center;background:#111310;color:#ffffff;font-weight:700;font-size:14px;border-radius:8px;">M.</span>
              </td>
              <td style="text-align:right;">
                <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${toneStyles.badgeBg};color:${toneStyles.badgeText};border:${toneStyles.badgeBorder};font-size:11px;font-weight:600;letter-spacing:0.04em;">${escapeHtml(badge)}</span>
              </td>
            </tr>
          </table>
          <h1 style="margin:22px 0 8px;font-size:20px;line-height:1.3;font-weight:600;color:#111310;">${escapeHtml(title)}</h1>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#4f544e;">${escapeHtml(message)}</p>
          ${detailRows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;border-top:1px solid #eceee9;">${detailRows}</table>` : ""}
          ${
            ctaLabel && ctaUrl
              ? `<div style="margin-top:24px;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 22px;background:${toneStyles.ctaBg};color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;border-radius:999px;">${escapeHtml(ctaLabel)}</a></div>`
              : ""
          }
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#fafbf9;border-top:1px solid #eceee9;font-size:12px;color:#777b77;">
          Magari Network · Car Rental Service
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function buildInvoiceOrReceiptEmailHtml(rental, { origin = "", isReceipt = false } = {}) {
  const invoiceNumber = `INV-${String(rental.id || "").slice(0, 8).toUpperCase()}`
  const duration = Number(rental.days) || 0
  const dailyRate = Number(rental.pricePerDay) || (duration ? Number(rental.totalCost || 0) / duration : 0)
  const docUrl = origin && rental.id ? `${origin}/invoices/${encodeURIComponent(rental.id)}` : ""
  const statusText = isReceipt ? "PAID" : "PAYMENT DUE"
  const statusColor = isReceipt ? "#55713e" : "#b45309"

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:${isReceipt ? "#f0f5eb" : "#f2f4f8"};font-family:'Courier New',Courier,monospace;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e6;">
      <tr>
        <td style="padding:36px 36px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="vertical-align:top;">
                <div style="width:44px;height:44px;line-height:44px;text-align:center;background:#141414;color:#ffffff;font-family:sans-serif;font-weight:700;font-size:16px;">M.</div>
              </td>
              <td style="text-align:right;font-size:13px;line-height:20px;">
                <div style="letter-spacing:2px;color:#222222;">MAGARI NETWORK</div>
                <div style="color:#888888;">CAR RENTAL SERVICE</div>
              </td>
            </tr>
          </table>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:32px;">
            <tr>
              <td style="vertical-align:top;">
                <div style="font-size:14px;color:#171717;">RECIPIENT</div>
                <div style="margin-top:10px;font-size:13px;line-height:20px;color:#666666;">
                  <div>${escapeHtml(rental.userName || "Customer")}</div>
                  ${rental.userEmail ? `<div>${escapeHtml(rental.userEmail)}</div>` : ""}
                  ${rental.phoneNumber ? `<div>${escapeHtml(rental.phoneNumber)}</div>` : ""}
                </div>
              </td>
              <td style="text-align:right;vertical-align:top;">
                <div style="font-size:26px;font-weight:700;line-height:32px;">${isReceipt ? "RECEIPT" : "INVOICE"}</div>
                <div style="margin-top:8px;font-size:13px;color:#171717;">INVOICE NUMBER</div>
                <div style="font-size:13px;color:#888888;">${escapeHtml(invoiceNumber)}</div>
                <div style="margin-top:6px;font-size:13px;font-weight:700;color:${statusColor};">${statusText}</div>
              </td>
            </tr>
          </table>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:32px;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="border-bottom:1px solid #e6e6e6;">
                <th style="padding:0 0 10px;text-align:left;font-weight:400;">RENTAL</th>
                <th style="padding:0 0 10px;text-align:center;font-weight:400;">RATE</th>
                <th style="padding:0 0 10px;text-align:center;font-weight:400;">DAYS</th>
                <th style="padding:0 0 10px;text-align:right;font-weight:400;">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:14px 4px 14px 0;color:#666666;">${escapeHtml(rental.carBrand || "Rental vehicle")}</td>
                <td style="padding:14px 0;text-align:center;color:#666666;white-space:nowrap;">${escapeHtml(formatTSh(dailyRate))}</td>
                <td style="padding:14px 0;text-align:center;color:#666666;">${duration}</td>
                <td style="padding:14px 0;text-align:right;color:#171717;font-weight:700;white-space:nowrap;">${escapeHtml(formatTSh(rental.totalCost))}</td>
              </tr>
            </tbody>
          </table>

          <div style="margin-top:12px;border-top:1px solid #e6e6e6;padding-top:16px;text-align:right;font-size:15px;font-weight:700;">
            ${isReceipt ? "TOTAL PAID" : "TOTAL DUE"}: ${escapeHtml(formatTSh(rental.totalCost))}
          </div>

          <div style="margin-top:24px;font-size:13px;line-height:20px;color:#666666;">
            <div><strong>PAYMENT METHOD:</strong> ${escapeHtml(rental.paymentMethod || "Not selected")}</div>
            <div><strong>PAYMENT NUMBER:</strong> ${escapeHtml(rental.paymentNumber || "Not provided")}</div>
            <div style="margin-top:8px;">Rental period: ${escapeHtml(rental.startDate || "—")} to ${escapeHtml(rental.endDate || "—")}.</div>
          </div>

          ${
            docUrl
              ? `<div style="margin-top:24px;"><a href="${escapeHtml(docUrl)}" style="display:inline-block;padding:10px 18px;background:#141414;color:#ffffff;text-decoration:none;font-family:sans-serif;font-size:13px;font-weight:600;">View printable ${isReceipt ? "receipt" : "invoice"}</a></div>`
              : ""
          }
        </td>
      </tr>
      <tr>
        <td style="padding:14px 36px;border-top:1px solid #e6e6e6;font-size:12px;color:#888888;">
          Magari Network · ${isReceipt ? "Rental payment receipt" : "Rental invoice"}
        </td>
      </tr>
    </table>
  </body>
</html>`
}
