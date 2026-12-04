"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { analyzeFrameQuality } from "@/lib/facial-liveness/image-quality"
import {
  evaluateFacePosition,
  isPoseMatchingStep,
  LIVENESS_STEPS,
} from "@/lib/facial-liveness/face-geometry"
import { useCameraStream } from "@/lib/facial-liveness/useCameraStream"
import { useFaceLandmarker } from "@/lib/facial-liveness/useFaceLandmarker"

const DETECTION_INTERVAL_MS = 100

export default function FacialLivenessCapture({
  onCapture,
  onCancel,
  submitting = false,
  submitLabel = "Complete verification",
}) {
  const {
    videoRef,
    isMirrored,
    isReady: isCameraReady,
    isStarting: isCameraStarting,
    error: cameraError,
    canSwitchCamera,
    startCamera,
    stopStream,
    switchCamera,
  } = useCameraStream()

  const {
    isLoading: isModelLoading,
    isLoaded: isModelLoaded,
    error: modelError,
    loadModel,
    detectForVideo,
  } = useFaceLandmarker()

  const analysisCanvasRef = useRef(null)
  const analysisCtxRef = useRef(null)
  const rafRef = useRef(null)
  const lastDetectTimeRef = useRef(0)
  const stepHoldStartRef = useRef(null)
  const stepIndexRef = useRef(0)
  const capturesRef = useRef({})

  const [consentGiven, setConsentGiven] = useState(false)
  const [phase, setPhase] = useState("consent") // consent | active | captured
  const [stepIndex, setStepIndex] = useState(0)
  const [instruction, setInstruction] = useState("Position your face inside the frame.")
  const [faceStatus, setFaceStatus] = useState({ count: 0, positioned: false })
  const [qualityStatus, setQualityStatus] = useState({
    lightingStatus: "unknown",
    lightingMessage: "Checking lighting...",
    isLightingOk: false,
    isSharp: false,
  })
  const [stepCooldown, setStepCooldown] = useState(null)
  const [capturedImage, setCapturedImage] = useState(null)

  const resetVerificationState = useCallback(() => {
    stepIndexRef.current = 0
    stepHoldStartRef.current = null
    capturesRef.current = {}
    setStepIndex(0)
    setStepCooldown(null)
    setInstruction("Position your face inside the frame.")
    setFaceStatus({ count: 0, positioned: false })
  }, [])

  const handleStart = useCallback(async () => {
    if (!consentGiven) return
    resetVerificationState()
    setCapturedImage(null)
    setPhase("active")

    const [cameraOk, landmarker] = await Promise.all([startCamera(), loadModel()])
    if (!cameraOk || !landmarker) {
      return
    }
  }, [consentGiven, loadModel, resetVerificationState, startCamera])

  const handleCancel = useCallback(() => {
    stopStream()
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    onCancel?.()
  }, [onCancel, stopStream])

  const captureCurrentVideoFrame = useCallback(() => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return Promise.resolve(null)

    const captureCanvas = document.createElement("canvas")
    captureCanvas.width = video.videoWidth
    captureCanvas.height = video.videoHeight
    const ctx = captureCanvas.getContext("2d")
    if (!ctx) return Promise.resolve(null)

    if (isMirrored) {
      ctx.translate(captureCanvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height)

    const dataUrl = captureCanvas.toDataURL("image/jpeg", 0.92)
    return new Promise((resolve) => {
      if (typeof captureCanvas.toBlob === "function") {
        captureCanvas.toBlob((blob) => {
          if (blob) {
            resolve({ blob, dataUrl })
          } else {
            fetch(dataUrl).then((r) => r.blob()).then((b) => resolve({ blob: b, dataUrl })).catch(() => resolve(null))
          }
        }, "image/jpeg", 0.92)
      } else {
        fetch(dataUrl).then((r) => r.blob()).then((b) => resolve({ blob: b, dataUrl })).catch(() => resolve(null))
      }
    })
  }, [isMirrored, videoRef])

  const finalizeAllCaptures = useCallback(async () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const frontCapture = capturesRef.current.move_closer || (await captureCurrentVideoFrame())
    const leftCapture = capturesRef.current.turn_left || frontCapture
    const rightCapture = capturesRef.current.turn_right || (await captureCurrentVideoFrame()) || frontCapture
    if (!frontCapture) return

    stopStream()
    setCapturedImage({
      blob: frontCapture.blob,
      dataUrl: frontCapture.dataUrl,
      captures: {
        front: frontCapture,
        left: leftCapture,
        right: rightCapture,
      },
      metadata: {
        completedSteps: LIVENESS_STEPS.map((s) => s.id),
        capturedAt: new Date().toISOString(),
      },
    })
    setPhase("captured")
  }, [captureCurrentVideoFrame, stopStream])

  // Throttled detection loop
  useEffect(() => {
    if (phase !== "active") return
    if (!isCameraReady || !isModelLoaded) return

    if (!analysisCanvasRef.current) {
      analysisCanvasRef.current = document.createElement("canvas")
      analysisCtxRef.current = analysisCanvasRef.current.getContext("2d", { willReadFrequently: true })
    }

    let cancelled = false

    const tick = (now) => {
      if (cancelled) return
      rafRef.current = requestAnimationFrame(tick)

      if (now - lastDetectTimeRef.current < DETECTION_INTERVAL_MS) return
      lastDetectTimeRef.current = now

      const video = videoRef.current
      if (!video || video.readyState < 2) return

      const quality = analyzeFrameQuality(video, analysisCanvasRef.current, analysisCtxRef.current)
      setQualityStatus(quality)

      const detection = detectForVideo(video, performance.now())
      const position = evaluateFacePosition(detection?.faceLandmarks || [], isMirrored)
      setFaceStatus({ count: position.faceCount, positioned: position.isPositioned })

      if (!position.isPositioned) {
        stepHoldStartRef.current = null
        setInstruction(position.instruction)
        return
      }

      if (!quality.isLightingOk) {
        stepHoldStartRef.current = null
        setInstruction(quality.lightingMessage)
        return
      }

      if (!quality.isSharp) {
        stepHoldStartRef.current = null
        setInstruction("Hold steady. Image is too blurry.")
        return
      }

      if (stepCooldown !== null) return

      const currentStep = LIVENESS_STEPS[stepIndexRef.current]
      if (!currentStep) return

      setInstruction(currentStep.instruction)

      if (isPoseMatchingStep(currentStep.id, position.pose, position.size)) {
        if (!stepHoldStartRef.current) {
          stepHoldStartRef.current = now
        } else if (now - stepHoldStartRef.current >= currentStep.holdMs) {
          stepHoldStartRef.current = null
          const stepId = currentStep.id
          const nextIndex = stepIndexRef.current + 1

          if (nextIndex >= LIVENESS_STEPS.length) {
            setStepIndex(LIVENESS_STEPS.length)
            cancelled = true
            captureCurrentVideoFrame().then((frame) => {
              if (frame) capturesRef.current[stepId] = frame
              finalizeAllCaptures()
            })
          } else {
            stepIndexRef.current = nextIndex
            setStepIndex(nextIndex)
            setStepCooldown(3)
            captureCurrentVideoFrame().then((frame) => {
              if (frame) capturesRef.current[stepId] = frame
            })
          }
        }
      } else {
        stepHoldStartRef.current = null
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      cancelled = true
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [captureCurrentVideoFrame, detectForVideo, finalizeAllCaptures, isCameraReady, isMirrored, isModelLoaded, phase, stepCooldown, videoRef])

  useEffect(() => {
    if (phase !== "active" || stepCooldown === null) return
    if (stepCooldown <= 0) {
      setStepCooldown(null)
      return
    }
    const timer = setTimeout(() => {
      setStepCooldown((prev) => (prev !== null ? prev - 1 : null))
    }, 1000)
    return () => clearTimeout(timer)
  }, [phase, stepCooldown])

  const handleRetake = async () => {
    setCapturedImage(null)
    resetVerificationState()
    setPhase("active")
    await startCamera()
  }

  const progressPercent = Math.round((stepIndex / LIVENESS_STEPS.length) * 100)
  const isReadyAndAligned = faceStatus.positioned && qualityStatus.isLightingOk && qualityStatus.isSharp
  const borderColorClass = isReadyAndAligned ? "border-emerald-500" : "border-red-500"

  const activeError = cameraError || modelError

  if (phase === "consent") {
    return (
      <div className="space-y-6">
        <div className="grid gap-3 border-y py-5 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
              <Sun className="size-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-foreground">Even lighting</p>
              <p className="text-xs text-muted-foreground">Face a clear light source</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
              <UserCheck className="size-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-foreground">Only you in frame</p>
              <p className="text-xs text-muted-foreground">Keep background clear</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef3e9] text-[#55713e]">
              <Sparkles className="size-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-foreground">3 quick prompts</p>
              <p className="text-xs text-muted-foreground">Auto-captures when ready</p>
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 py-1 text-sm text-foreground">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(event) => setConsentGiven(event.target.checked)}
            className="size-4 rounded accent-[#71855d]"
          />
          <span>
            I consent to capture my live facial photo for partner identity verification.
          </span>
        </label>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="outline" onClick={handleCancel}>
            Back to document
          </Button>
          <Button
            type="button"
            className="gap-2 bg-[#71855d] hover:bg-[#61744f]"
            disabled={!consentGiven}
            onClick={handleStart}
          >
            <Camera className="size-4" />
            Start facial check
          </Button>
        </div>
      </div>
    )
  }

  if (phase === "captured" && capturedImage) {
    const captureItems = [
      { key: "front", label: "Front", src: capturedImage.captures?.front?.dataUrl || capturedImage.dataUrl },
      { key: "left", label: "Left turn", src: capturedImage.captures?.left?.dataUrl },
      { key: "right", label: "Right turn", src: capturedImage.captures?.right?.dataUrl },
    ].filter((item) => Boolean(item.src))

    return (
      <div className="space-y-5">
        <div className="space-y-3 rounded-xl border bg-[#f8faf7] p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {captureItems.map((item) => (
              <div key={item.key} className="space-y-1.5">
                <div className="aspect-[4/3] overflow-hidden rounded-lg border bg-black shadow-xs">
                  <img
                    src={item.src}
                    alt={`${item.label} facial capture`}
                    className="size-full object-cover"
                  />
                </div>
                <p className="text-center text-xs font-medium text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#55713e]">
            <CheckCircle2 className="size-4" />
            <span>All 3 facial captures ready for review</span>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleCancel} disabled={submitting}>
              Cancel
            </Button>
            <Button type="button" variant="outline" className="gap-1.5" onClick={handleRetake} disabled={submitting}>
              <RefreshCw className="size-3.5" />
              Retake
            </Button>
          </div>
          <Button
            type="button"
            className="bg-[#71855d] hover:bg-[#61744f]"
            disabled={submitting}
            onClick={() => onCapture?.(capturedImage)}
          >
            {submitting ? "Submitting..." : submitLabel}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {activeError && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{activeError}</span>
            <Button type="button" size="sm" variant="outline" onClick={handleStart}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className={`relative mx-auto aspect-[4/3] w-full max-w-lg overflow-hidden rounded-2xl border-2 bg-zinc-950 shadow-sm transition-colors duration-200 ${borderColorClass}`}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`size-full object-cover ${isMirrored ? "-scale-x-100" : ""}`}
        />

        {/* Minimalistic alignment oval */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 h-[74%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full border transition-colors duration-200 ${
            isReadyAndAligned ? "border-emerald-500/80" : "border-red-500/80"
          }`}
        />

        {/* Loading overlay */}
        {(isCameraStarting || isModelLoading) && !activeError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/75 text-white">
            <Loader2 className="size-7 animate-spin" />
            <p className="text-xs font-medium">
              {isCameraStarting ? "Starting camera..." : "Loading face detection..."}
            </p>
          </div>
        )}

        {/* Top status pills */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className={`backdrop-blur-md ${
                faceStatus.positioned
                  ? "bg-[#e8f1e2]/90 text-[#3c5229]"
                  : "bg-black/60 text-white"
              }`}
            >
              {faceStatus.count === 1 ? "Face detected" : faceStatus.count > 1 ? "Multiple faces" : "No face"}
            </Badge>
            <Badge
              variant="secondary"
              className={`backdrop-blur-md ${
                qualityStatus.isLightingOk
                  ? "bg-[#e8f1e2]/90 text-[#3c5229]"
                  : "bg-amber-500/90 text-white"
              }`}
            >
              {qualityStatus.lightingStatus === "too_dark"
                ? "Low light"
                : qualityStatus.lightingStatus === "too_bright"
                  ? "Too bright"
                  : "Lighting OK"}
            </Badge>
          </div>

          {canSwitchCamera && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={switchCamera}
              className="h-7 gap-1 bg-black/60 px-2.5 text-xs text-white hover:bg-black/80"
            >
              <RefreshCw className="size-3" />
              Switch
            </Button>
          )}
        </div>

        {/* Step transition countdown */}
        {stepCooldown !== null && stepCooldown > 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[1px]">
            <div className="relative flex size-28 items-center justify-center">
              <div className="absolute inset-0 animate-spin rounded-full border-4 border-white/25 border-t-emerald-400" />
              <span className="text-5xl font-bold tracking-tight text-white drop-shadow-md">
                {stepCooldown}
              </span>
            </div>
          </div>
        )}

        {/* Bottom live instruction bar */}
        <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/70 px-4 py-2.5 text-center text-white backdrop-blur-md">
          <p className="text-sm font-medium">
            {stepCooldown !== null && stepCooldown > 0
              ? `Great! Next step in ${stepCooldown}...`
              : instruction}
          </p>
        </div>
      </div>

      {/* Progress indicator */}
      <div className="mx-auto max-w-lg space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Step {Math.min(stepIndex + 1, LIVENESS_STEPS.length)} of {LIVENESS_STEPS.length}
          </span>
          <span>{progressPercent}%</span>
        </div>
        <Progress value={progressPercent} className="h-2" />
      </div>

      <div className="flex justify-start">
        <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={handleCancel}>
          <X className="size-4" />
          Cancel verification
        </Button>
      </div>
    </div>
  )
}
