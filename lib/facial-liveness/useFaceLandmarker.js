"use client"

import { useCallback, useEffect, useRef, useState } from "react"

const WASM_BASE_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm"
const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"

export function useFaceLandmarker() {
  const landmarkerRef = useRef(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const [error, setError] = useState("")

  const loadModel = useCallback(async () => {
    if (landmarkerRef.current) {
      setIsLoaded(true)
      return landmarkerRef.current
    }

    setIsLoading(true)
    setError("")
    try {
      const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision")
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE_URL)
      const landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numFaces: 2,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      })

      landmarkerRef.current = landmarker
      setIsLoaded(true)
      return landmarker
    } catch (loadError) {
      console.error("[FacialLiveness] Failed to load MediaPipe FaceLandmarker:", loadError)
      setError("Could not initialize face detection. Check your connection and try again.")
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  const detectForVideo = useCallback((video, timestampMs) => {
    if (!landmarkerRef.current || !video || video.readyState < 2) return null
    try {
      return landmarkerRef.current.detectForVideo(video, timestampMs)
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    return () => {
      if (landmarkerRef.current) {
        landmarkerRef.current.close()
        landmarkerRef.current = null
      }
    }
  }, [])

  return {
    isLoading,
    isLoaded,
    error,
    loadModel,
    detectForVideo,
  }
}
