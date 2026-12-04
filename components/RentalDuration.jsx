"use client"

import { useEffect, useState } from "react"
import { Progress } from "@/components/ui/progress"
import { getRentalDuration } from "@/lib/rental-duration"

export default function RentalDuration({ rental }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const duration = getRentalDuration(rental.startDate, rental.endDate, rental.days, now)
  if (!duration || ["completed", "cancelled"].includes(rental.status)) return null

  const isExpired = duration.status === "expired"
  const isEndingSoon = duration.status === "ending_soon"
  const textClass = isExpired
    ? "font-medium text-rose-700/90"
    : isEndingSoon
      ? "font-medium text-amber-700/90"
      : "text-muted-foreground"
  const trackClass = isExpired
    ? "bg-rose-100/70"
    : isEndingSoon
      ? "bg-amber-100/70"
      : ""
  const indicatorClass = isExpired
    ? "bg-rose-400"
    : isEndingSoon
      ? "bg-amber-400"
      : "bg-[#71855d]"

  return (
    <div className="mt-3 space-y-1.5">
      <div className={`flex items-center justify-between gap-2 text-xs ${textClass}`}>
        <span>{duration.label}</span>
        <span>{isExpired ? "Overdue" : `${Math.round(duration.progress)}%`}</span>
      </div>
      <Progress value={duration.progress} className={`h-1.5 ${trackClass}`} indicatorClassName={indicatorClass} />
    </div>
  )
}
