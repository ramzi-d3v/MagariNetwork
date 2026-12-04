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

    let rawCars = []
    let rentedCarIds = new Set()
    let carsLoaded = false

    const syncCars = () => {
      if (!carsLoaded) return
      const availableCars = rawCars.filter(
        (car) => car.status === "available" && !rentedCarIds.has(car.id),
      )
      setCars(availableCars)
      setError("")
      setLoading(false)
    }

    const carsQuery = query(collection(db, "cars"), where("isPublished", "==", true))
    const unsubCars = onSnapshot(carsQuery, (snapshot) => {
      rawCars = snapshot.docs.map((carDoc) => ({ id: carDoc.id, ...carDoc.data() }))
      carsLoaded = true
      syncCars()
    }, (snapshotError) => {
      console.error("[Fleet] Unable to load published cars:", snapshotError)
      setError("Unable to load cars right now. Please try again later.")
      setLoading(false)
    })

    const unsubReservations = onSnapshot(collection(db, "carReservations"), (snapshot) => {
      const todayStr = new Date().toLocaleDateString("en-CA")
      const nextRentedIds = new Set()
      snapshot.docs.forEach((resDoc) => {
        const res = resDoc.data()
        if (
          res?.carId &&
          !["completed", "cancelled"].includes(res.status) &&
          (!res.startDate || res.startDate <= todayStr)
        ) {
          nextRentedIds.add(res.carId)
        }
      })
      rentedCarIds = nextRentedIds
      syncCars()
    }, (snapshotError) => {
      console.warn("[Fleet] Unable to load reservations:", snapshotError)
    })

    return () => {
      unsubCars()
      unsubReservations()
    }
  }, [])

  return { cars, loading, error }
}
