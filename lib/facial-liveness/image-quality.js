const ANALYSIS_WIDTH = 160
const ANALYSIS_HEIGHT = 120
const DARK_LUMINANCE_THRESHOLD = 52
const BRIGHT_LUMINANCE_THRESHOLD = 215
const OVEREXPOSED_PIXEL_THRESHOLD = 248
const OVEREXPOSED_RATIO_THRESHOLD = 0.35
const BLUR_LAPLACIAN_THRESHOLD = 32

/**
 * Analyzes frame brightness, overexposure, and sharpness using a downscaled Canvas buffer.
 */
export function analyzeFrameQuality(video, canvas, context) {
  if (!video || !canvas || !context || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    return {
      lightingStatus: "unknown",
      lightingMessage: "Initializing camera...",
      isLightingOk: false,
      isSharp: false,
      qualityMessage: "Initializing camera...",
      meanLuminance: 0,
      sharpness: 0,
    }
  }

  if (canvas.width !== ANALYSIS_WIDTH || canvas.height !== ANALYSIS_HEIGHT) {
    canvas.width = ANALYSIS_WIDTH
    canvas.height = ANALYSIS_HEIGHT
  }

  context.drawImage(video, 0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)
  const { data } = context.getImageData(0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)
  const pixelCount = ANALYSIS_WIDTH * ANALYSIS_HEIGHT
  const gray = new Float32Array(pixelCount)

  let luminanceSum = 0
  let overexposedCount = 0

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4
    const r = data[offset]
    const g = data[offset + 1]
    const b = data[offset + 2]
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    gray[i] = lum
    luminanceSum += lum
    if (lum >= OVEREXPOSED_PIXEL_THRESHOLD) {
      overexposedCount += 1
    }
  }

  const meanLuminance = luminanceSum / pixelCount
  const overexposedRatio = overexposedCount / pixelCount

  // Laplacian variance on center 60% ROI for face sharpness
  const startX = Math.floor(ANALYSIS_WIDTH * 0.2)
  const endX = Math.floor(ANALYSIS_WIDTH * 0.8)
  const startY = Math.floor(ANALYSIS_HEIGHT * 0.15)
  const endY = Math.floor(ANALYSIS_HEIGHT * 0.85)

  let lapSum = 0
  let lapSqSum = 0
  let lapCount = 0

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const idx = y * ANALYSIS_WIDTH + x
      const lap =
        gray[idx - ANALYSIS_WIDTH] +
        gray[idx + ANALYSIS_WIDTH] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx]
      lapSum += lap
      lapSqSum += lap * lap
      lapCount += 1
    }
  }

  const lapMean = lapCount ? lapSum / lapCount : 0
  const sharpness = lapCount ? lapSqSum / lapCount - lapMean * lapMean : 0

  let lightingStatus = "good"
  let lightingMessage = "Lighting looks good"
  let isLightingOk = true

  if (meanLuminance < DARK_LUMINANCE_THRESHOLD) {
    lightingStatus = "too_dark"
    lightingMessage = "It's too dark. Move to a brighter area."
    isLightingOk = false
  } else if (meanLuminance > BRIGHT_LUMINANCE_THRESHOLD || overexposedRatio > OVEREXPOSED_RATIO_THRESHOLD) {
    lightingStatus = "too_bright"
    lightingMessage = "Too much light. Adjust your position."
    isLightingOk = false
  }

  const isSharp = sharpness >= BLUR_LAPLACIAN_THRESHOLD
  const qualityMessage = !isLightingOk
    ? lightingMessage
    : !isSharp
      ? "Image is blurry. Hold steady."
      : "Image quality is clear"

  return {
    lightingStatus,
    lightingMessage,
    isLightingOk,
    isSharp,
    qualityMessage,
    meanLuminance: Math.round(meanLuminance),
    sharpness: Math.round(sharpness),
  }
}
