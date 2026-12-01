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

  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{duration.label}</span>
        <span>{Math.round(duration.progress)}%</span>
      </div>
      <Progress value={duration.progress} className="h-1.5" />
    </div>
  )
}
