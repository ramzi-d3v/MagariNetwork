import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { db } from "./firebaseInit"

export async function logActivity({ targetId, targetType, action, details, userId, userName, userPicture }) {
  try {
    if (!db) return
    await addDoc(collection(db, "auditLogs"), {
      targetId: targetId || "",
      targetType: targetType || "",
      action: action || "",
      details: details || "",
      userId: userId || "",
      userName: userName || "",
      userPicture: userPicture || "",
      createdAt: serverTimestamp(),
    })
  } catch (err) {
    console.warn("[auditLogger] Failed to log activity:", err?.message || err)
  }
}
