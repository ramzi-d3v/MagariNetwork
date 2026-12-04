"use client"

import { useCallback, useEffect, useRef, useState } from "react"

function getFriendlyCameraError(error) {
  const name = error?.name || ""
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera permission was denied. Allow camera access in your browser settings and try again."
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found on this device."
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your camera is currently in use by another application."
  }
  if (name === "OverconstrainedError") {
    return "Could not access the requested camera."
  }
  return "Unable to start your camera. Check browser permissions and try again."
}

export function useCameraStream() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [devices, setDevices] = useState([])
  const [activeDeviceId, setActiveDeviceId] = useState("")
  const [facingMode, setFacingMode] = useState("user")
  const [isReady, setIsReady] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState("")

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsReady(false)
  }, [])

  const refreshDevices = useCallback(async () => {
    if (!navigator?.mediaDevices?.enumerateDevices) return []
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      const videoInputs = allDevices.filter((device) => device.kind === "videoinput")
      setDevices(videoInputs)
      return videoInputs
    } catch {
      return []
    }
  }, [])

  const startCamera = useCallback(async (options = {}) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera access is not supported in this browser.")
      return false
    }

    setIsStarting(true)
    setError("")
    stopStream()

    const requestedDeviceId = options.deviceId ?? activeDeviceId
    const requestedFacingMode = options.facingMode ?? facingMode

    const videoConstraint = requestedDeviceId
      ? { deviceId: { exact: requestedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
      : { facingMode: { ideal: requestedFacingMode }, width: { ideal: 1280 }, height: { ideal: 720 } }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false,
      })

      streamRef.current = stream
      const videoTrack = stream.getVideoTracks()[0]
      const settings = videoTrack?.getSettings?.() || {}
      if (settings.deviceId) setActiveDeviceId(settings.deviceId)
      if (settings.facingMode) setFacingMode(settings.facingMode)

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }

      await refreshDevices()
      setIsReady(true)
      return true
    } catch (cameraError) {
      setError(getFriendlyCameraError(cameraError))
      return false
    } finally {
      setIsStarting(false)
    }
  }, [activeDeviceId, facingMode, refreshDevices, stopStream])

  const switchCamera = useCallback(async () => {
    const currentDevices = devices.length ? devices : await refreshDevices()
    if (currentDevices.length > 1) {
      const currentIndex = currentDevices.findIndex((d) => d.deviceId === activeDeviceId)
      const nextDevice = currentDevices[(currentIndex + 1) % currentDevices.length]
      await startCamera({ deviceId: nextDevice.deviceId })
      return
    }
    const nextFacing = facingMode === "user" ? "environment" : "user"
    setFacingMode(nextFacing)
    setActiveDeviceId("")
    await startCamera({ deviceId: "", facingMode: nextFacing })
  }, [activeDeviceId, devices, facingMode, refreshDevices, startCamera])

  useEffect(() => stopStream, [stopStream])

  return {
    videoRef,
    devices,
    facingMode,
    isMirrored: facingMode !== "environment",
    isReady,
    isStarting,
    error,
    canSwitchCamera: devices.length > 1,
    startCamera,
    stopStream,
    switchCamera,
  }
}
