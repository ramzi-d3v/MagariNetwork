"use client"

import React, { createContext, useContext, useEffect, useState, useCallback } from "react"
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth"
import {
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore"
import { auth, db } from "@/firebase/firebaseInit"
import { useStore } from "@/lib/store"
import { logActivity } from "@/firebase/auditLogger"

export const getFriendlyAuthErrorMessage = (error) => {
  if (!error) return "An unknown error occurred."
  const code = error.code || ""
  switch (code) {
    case "auth/invalid-email": return "Please provide a valid email address."
    case "auth/user-disabled": return "This account has been disabled."
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential": return "Invalid email or password. Please try again."
    case "auth/email-already-in-use": return "An account with this email already exists."
    case "auth/weak-password": return "Password is too weak. Use at least 6 characters."
    case "auth/popup-closed-by-user": return "Sign-in popup was closed."
    case "auth/network-request-failed": return "Network error. Check your internet connection."
    case "auth/too-many-requests": return "Too many attempts. Try again later."
    default: return error.message || "Authentication failed."
  }
}

export const AuthContext = createContext(null)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within an AuthProvider")
  return context
}

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null)
  const [isFetchingAuthUser, setIsFetchingAuthUser] = useState(true)
  const [error, setError] = useState(null)

  const { setUser: setStoreUser, logout: storeLogout } = useStore()

  // Build a consistent user profile object
  const buildProfile = (firebaseUser, userData = {}) => {
    const userRoles = (userData.roles?.length > 0)
      ? userData.roles
      : (userData.role ? [userData.role] : ["customer"])
    const primaryRole = userData.role || userRoles[0] || "customer"
    const isCustomer = primaryRole === "customer" || userRoles.includes("customer")
    const isPartnerRole = primaryRole === "partner" || userRoles.includes("partner")
    const isSuspended = userData.status === "suspended" || userData.status === "blocked"
    const isAutoActive = !isSuspended && (Boolean(userData.isAdmin) || isCustomer || isPartnerRole)

    return {
      uid: firebaseUser.uid,
      userId: firebaseUser.uid,
      email: firebaseUser.email || userData.email || "",
      displayName: firebaseUser.displayName || userData.displayName || firebaseUser.email?.split("@")[0] || "User",
      role: primaryRole,
      roles: userRoles,
      isAdmin: Boolean(userData.isAdmin),
      isActive: isAutoActive ? true : (userData.isActive !== undefined ? Boolean(userData.isActive) : userData.status === "approved"),
      profilePicture: userData.profilePicture || firebaseUser.photoURL || "",
      status: isAutoActive ? "approved" : (userData.status || "pending"),
      ...userData,
      uid: firebaseUser.uid,
      userId: firebaseUser.uid,
    }
  }

  // Google Sign-In
  const signInWithGoogle = async (additionalData = {}) => {
    try {
      setError(null)
      setIsFetchingAuthUser(true)
      const provider = new GoogleAuthProvider()
      provider.addScope("profile")
      provider.addScope("email")
      provider.setCustomParameters({ prompt: "select_account" })
      const result = await signInWithPopup(auth, provider)
      const firebaseUser = result.user

      const userDocRef = doc(db, "users", firebaseUser.uid)
      const userSnap = await getDoc(userDocRef)
      let userData = {}

      if (userSnap.exists()) {
        userData = userSnap.data()
      } else {
        const nameParts = firebaseUser.displayName?.split(" ") || []
        const assignedRole = additionalData.role === "partner" ? "partner" : "customer"
        userData = {
          userId: firebaseUser.uid,
          email: firebaseUser.email || "",
          displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0],
          firstName: nameParts[0] || "",
          lastName: nameParts.slice(1).join(" ") || "",
          profilePicture: firebaseUser.photoURL || "",
          role: assignedRole,
          roles: [assignedRole],
          isAdmin: false,
          isActive: true,
          status: "approved",
          authProvider: "google",
          createdAt: serverTimestamp(),
        }
        await setDoc(userDocRef, userData)
      }

      const profile = buildProfile(firebaseUser, userData)
      setAuthUser(profile)
      setStoreUser(profile)
      await logActivity({ targetId: firebaseUser.uid, targetType: "user", action: "login", details: `Signed in with Google`, userId: firebaseUser.uid, userName: profile.displayName })
      return profile
    } catch (err) {
      console.error("[Auth] Google sign-in failed:", err)
      const msg = getFriendlyAuthErrorMessage(err)
      setError(msg)
      throw new Error(msg)
    } finally {
      setIsFetchingAuthUser(false)
    }
  }

  // Email Sign In
  const signIn = async (email, password) => {
    try {
      setError(null)
      setIsFetchingAuthUser(true)
      const result = await signInWithEmailAndPassword(auth, email, password)
      const userDocRef = doc(db, "users", result.user.uid)
      const userSnap = await getDoc(userDocRef)
      let userData = userSnap.exists() ? userSnap.data() : {}

      if (!userSnap.exists()) {
        userData = {
          userId: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName || email.split("@")[0],
          role: "customer",
          roles: ["customer"],
          isAdmin: false,
          isActive: true,
          status: "approved",
          authProvider: "password",
          createdAt: serverTimestamp(),
        }
        await setDoc(userDocRef, userData)
      }

      const profile = buildProfile(result.user, userData)
      setAuthUser(profile)
      setStoreUser(profile)
      await logActivity({ targetId: result.user.uid, targetType: "user", action: "login", details: `Signed in with email: ${email}`, userId: result.user.uid, userName: profile.displayName })
      return profile
    } catch (err) {
      console.error("[Auth] Email sign-in failed:", err)
      const msg = getFriendlyAuthErrorMessage(err)
      setError(msg)
      throw new Error(msg)
    } finally {
      setIsFetchingAuthUser(false)
    }
  }

  // Email Sign Up
  const signUp = async (email, password, displayName, additionalData = {}) => {
    try {
      setError(null)
      setIsFetchingAuthUser(true)
      const result = await createUserWithEmailAndPassword(auth, email, password)
      if (displayName) await updateProfile(result.user, { displayName })

      const assignedRole = additionalData.role || "customer"
      const assignedRoles = additionalData.roles || [assignedRole]

      const newUserData = {
        userId: result.user.uid,
        email: result.user.email,
        displayName: displayName || email.split("@")[0],
        firstName: additionalData.firstName || displayName?.split(" ")[0] || "",
        lastName: additionalData.lastName || displayName?.split(" ").slice(1).join(" ") || "",
        phoneNumber: additionalData.phoneNumber || "",
        role: assignedRole,
        roles: assignedRoles,
        isAdmin: Boolean(additionalData.isAdmin),
        profilePicture: "",
        isActive: true,
        status: "approved",
        authProvider: "password",
        createdAt: serverTimestamp(),
        ...additionalData,
      }

      await setDoc(doc(db, "users", result.user.uid), newUserData)
      const profile = buildProfile(result.user, newUserData)
      setAuthUser(profile)
      setStoreUser(profile)
      await logActivity({ targetId: result.user.uid, targetType: "user", action: "registered", details: `Registered: ${email}`, userId: result.user.uid, userName: profile.displayName })
      return profile
    } catch (err) {
      console.error("[Auth] Account registration failed:", err)
      const msg = getFriendlyAuthErrorMessage(err)
      setError(msg)
      throw new Error(msg)
    } finally {
      setIsFetchingAuthUser(false)
    }
  }

  const logout = async () => {
    try {
      const uid = authUser?.uid
      const name = authUser?.displayName
      await firebaseSignOut(auth)
      if (uid) await logActivity({ targetId: uid, targetType: "user", action: "logout", details: "User logged out", userId: uid, userName: name })
      setAuthUser(null)
      storeLogout()
    } catch (err) {
      console.error("[Auth] Sign-out failed:", err)
      setError(err.message)
      throw err
    }
  }

  const resetPassword = async (email) => {
    try {
      setError(null)
      await sendPasswordResetEmail(auth, email)
      return true
    } catch (err) {
      console.error("[Auth] Password reset failed:", err)
      const msg = getFriendlyAuthErrorMessage(err)
      setError(msg)
      throw new Error(msg)
    }
  }

  const isAdmin = () => Boolean(
    authUser?.isAdmin === true ||
    authUser?.role === "admin" ||
    authUser?.role === "super_admin"
  )

  const isPartner = () => Boolean(
    authUser &&
    authUser.isActive !== false &&
    authUser.status !== "suspended" &&
    authUser.status !== "blocked" &&
    (authUser.role === "partner" || authUser.roles?.includes("partner"))
  )

  // Auth state listener with real-time user doc sync
  useEffect(() => {
    if (!auth) { setIsFetchingAuthUser(false); return }

    let userDocUnsubscribe = null

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (userDocUnsubscribe) { userDocUnsubscribe(); userDocUnsubscribe = null }

      if (firebaseUser) {
        const userDocRef = doc(db, "users", firebaseUser.uid)
        userDocUnsubscribe = onSnapshot(userDocRef, (snap) => {
          const userData = snap.exists() ? snap.data() : {}
          const profile = buildProfile(firebaseUser, userData)

          setAuthUser(profile)
          setStoreUser(profile)
          setIsFetchingAuthUser(false)
        }, () => { setIsFetchingAuthUser(false) })
      } else {
        setAuthUser(null)
        storeLogout()
        setIsFetchingAuthUser(false)
      }
    })

    return () => {
      unsubscribeAuth()
      if (userDocUnsubscribe) userDocUnsubscribe()
    }
  }, [])

  const isCustomer = Boolean(
    authUser &&
    (authUser.role === "customer" || authUser.roles?.includes("customer") || (!authUser.isAdmin && !authUser.roles?.length))
  )

  const value = {
    authUser,
    user: authUser,
    isFetchingAuthUser,
    loading: isFetchingAuthUser,
    isCustomer,
    error,
    signIn,
    signUp,
    signInWithGoogle,
    logout,
    signOut: logout,
    resetPassword,
    isAdmin,
    isPartner,
    setError,
    getFriendlyAuthErrorMessage,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthContext
