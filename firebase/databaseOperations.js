import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  query,
  where,
  orderBy,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore"
import { db } from "./firebaseInit"

export async function createDocument(data, collectionName) {
  try {
    const ref = await addDoc(collection(db, collectionName), {
      ...data,
      createdAt: serverTimestamp(),
    })
    return { id: ref.id, success: true }
  } catch (error) {
    console.error("createDocument error:", error)
    return { success: false, error }
  }
}

export async function getAllDocuments(collectionName) {
  try {
    const q = query(collection(db, collectionName), orderBy("createdAt", "desc"))
    const snapshot = await getDocs(q)
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  } catch (error) {
    try {
      const snapshot = await getDocs(collection(db, collectionName))
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
    } catch (innerErr) {
      console.error("getAllDocuments error:", innerErr)
      return []
    }
  }
}

export async function getSingleDocument(collectionName, docId) {
  try {
    const ref = doc(db, collectionName, docId)
    const snapshot = await getDoc(ref)
    if (snapshot.exists()) return { id: snapshot.id, ...snapshot.data() }
    return null
  } catch (error) {
    console.error("getSingleDocument error:", error)
    return null
  }
}

export async function getSingleDocByFieldName(collectionName, filters = []) {
  try {
    const constraints = filters.map((f) => where(f.fieldName, "==", f.value))
    const q = query(collection(db, collectionName), ...constraints)
    const snapshot = await getDocs(q)
    if (snapshot.empty) return null
    const d = snapshot.docs[0]
    return { id: d.id, ...d.data() }
  } catch (error) {
    console.error("getSingleDocByFieldName error:", error)
    return null
  }
}

export async function getMultipleDocsByFieldNames(collectionName, filters = [], orderByData = null) {
  const constraints = filters.map((f) => where(f.fieldName, "==", f.value))
  if (orderByData) constraints.push(orderBy(orderByData.field, orderByData.direction || "desc"))
  const q = query(collection(db, collectionName), ...constraints)
  const snapshot = await getDocs(q)
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export async function updateDocument(collectionName, docId, data) {
  try {
    const ref = doc(db, collectionName, docId)
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() })
    return { success: true }
  } catch (error) {
    console.error("updateDocument error:", error)
    return { success: false, error }
  }
}

export async function getBookingsForCar(carId) {
  try {
    const q = query(collection(db, "carReservations"), where("carId", "==", carId))
    const snapshot = await getDocs(q)
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  } catch (error) {
    console.error("getBookingsForCar error:", error)
    return []
  }
}

export async function createBooking(data) {
  try {
    const bookingRef = doc(collection(db, "bookings"))
    const reservationRef = doc(db, "carReservations", bookingRef.id)
    const batch = writeBatch(db)
    batch.set(bookingRef, { ...data, createdAt: serverTimestamp() })
    batch.set(reservationRef, {
      carId: data.carId,
      startDate: data.startDate,
      endDate: data.endDate,
      status: data.status,
    })
    await batch.commit()
    return { id: bookingRef.id, success: true }
  } catch (error) {
    console.error("createBooking error:", error)
    return { success: false, error }
  }
}

export async function deleteDocument(collectionName, docId) {
  try {
    await deleteDoc(doc(db, collectionName, docId))
    return { success: true }
  } catch (error) {
    console.error("deleteDocument error:", error)
    return { success: false, error }
  }
}
