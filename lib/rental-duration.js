export function getRentalDuration(startDate, endDate, plannedDays, now = new Date()) {
  if (!startDate) return null

  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = endDate ? Date.parse(`${endDate}T00:00:00Z`) : NaN
  if (!Number.isFinite(start)) return null

  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const totalDays = Math.max(1, Number(plannedDays) || (Number.isFinite(end) ? Math.ceil((end - start) / 86400000) : 1))
  const daysUntilStart = Math.ceil((start - today) / 86400000)

  if (daysUntilStart > 0) {
    return {
      status: "upcoming",
      label: `Starts in ${daysUntilStart} day${daysUntilStart === 1 ? "" : "s"}`,
      progress: 0,
      daysOverdue: 0,
      daysRemaining: totalDays + daysUntilStart,
    }
  }

  if (Number.isFinite(end) && today > end) {
    const daysOverdue = Math.max(1, Math.floor((today - end) / 86400000))
    return {
      status: "expired",
      label: `Expired · ${daysOverdue} day${daysOverdue === 1 ? "" : "s"} ago`,
      progress: 100,
      daysOverdue,
      daysRemaining: -daysOverdue,
    }
  }

  const daysRemaining = Number.isFinite(end)
    ? Math.max(0, Math.ceil((end - today) / 86400000))
    : Math.max(0, totalDays - Math.max(1, Math.floor((today - start) / 86400000) + 1))

  const elapsedDays = Math.min(totalDays, Math.max(1, Math.floor((today - start) / 86400000) + 1))
  const progress = Math.min(100, (elapsedDays / totalDays) * 100)
  const isEndingSoon = daysRemaining <= 2 || progress >= 75

  return {
    status: isEndingSoon ? "ending_soon" : "on_track",
    label: daysRemaining === 0
      ? `Ends today (day ${elapsedDays} of ${totalDays})`
      : `Rental day ${elapsedDays} of ${totalDays}`,
    progress,
    daysOverdue: 0,
    daysRemaining,
  }
}
