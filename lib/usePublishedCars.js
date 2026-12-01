"use client"

import { useEffect, useState } from "react"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { db } from "@/firebase/firebaseInit"

export function usePublishedCars() {
  const [cars, setCars] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!db) {
      setError("Car listings are unavailable because Firebase is not configured.")
      setLoading(false)
      return
    }

    const carsQuery = query(collection(db, "cars"), where("isPublished", "==", true))
    return onSnapshot(carsQuery, (snapshot) => {
      const availableCars = snapshot.docs
        .map((carDoc) => ({ id: carDoc.id, ...carDoc.data() }))
        .filter((car) => car.status === "available")
      setCars(availableCars)
      setError("")
      setLoading(false)
    }, (snapshotError) => {
      console.error("[Fleet] Unable to load published cars:", snapshotError)
      setError("Unable to load cars right now. Please try again later.")
      setLoading(false)
    })
  }, [])

  return { cars, loading, error }
}
