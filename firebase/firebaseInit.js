import { initializeApp, getApps } from "firebase/app"
import { getFirestore } from "firebase/firestore"
import { getAuth } from "firebase/auth"
import { getStorage } from "firebase/storage"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
}

function getFirebaseApp() {
  try {
    return getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]
  } catch (err) {
    console.warn("[FirebaseInit] getApp error:", err?.message || err)
    return getApps()[0] || null
  }
}

let _db, _auth, _storage

export function getDb() {
  if (!_db) {
    try {
      const app = getFirebaseApp()
      if (app) _db = getFirestore(app)
    } catch (err) {
      console.warn("[FirebaseInit] getDb error:", err?.message || err)
    }
  }
  return _db
}

export function getFirebaseAuth() {
  if (!_auth) {
    try {
      const app = getFirebaseApp()
      if (app) _auth = getAuth(app)
    } catch (err) {
      console.warn("[FirebaseInit] getFirebaseAuth error:", err?.message || err)
    }
  }
  return _auth
}

export function getFirebaseStorage() {
  if (!_storage) {
    try {
      const app = getFirebaseApp()
      if (app) _storage = getStorage(app)
    } catch (err) {
      console.warn("[FirebaseInit] getFirebaseStorage error:", err?.message || err)
    }
  }
  return _storage
}

export const app = getFirebaseApp()
export const db = getDb()
export const auth = getFirebaseAuth()
export const storage = getFirebaseStorage()

const firebase = { app, db, auth, storage, getDb, getFirebaseAuth, getFirebaseStorage }
export default firebase
