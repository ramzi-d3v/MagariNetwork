export function getRentalDuration(startDate, endDate, plannedDays, now = new Date()) {
  if (!startDate) return null

  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = endDate ? Date.parse(`${endDate}T00:00:00Z`) : NaN
  if (!Number.isFinite(start)) return null

  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const totalDays = Math.max(1, Number(plannedDays) || (Number.isFinite(end) ? Math.ceil((end - start) / 86400000) : 1))
  const daysUntilStart = Math.ceil((start - today) / 86400000)

  if (daysUntilStart > 0) return { label: `Starts in ${daysUntilStart} day${daysUntilStart === 1 ? "" : "s"}`, progress: 0 }

  const elapsedDays = Math.min(totalDays, Math.max(1, Math.floor((today - start) / 86400000) + 1))
  return {
    label: `Rental day ${elapsedDays} of ${totalDays}`,
    progress: Math.min(100, (elapsedDays / totalDays) * 100),
  }
}
