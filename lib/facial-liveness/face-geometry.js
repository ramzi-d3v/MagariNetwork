export const LIVENESS_STEPS = [
  { id: "move_closer", instruction: "Move closer.", holdMs: 150 },
  { id: "turn_left", instruction: "Slowly turn your head to the left.", holdMs: 200 },
  { id: "turn_right", instruction: "Slowly turn your head to the right.", holdMs: 200 },
]

/**
 * Estimates yaw, pitch, and roll from MediaPipe FaceLandmarker 468/478-point landmarks.
 * Note: Video preview is mirrored for front-facing cameras, so yaw sign is inverted for user-left/right.
 */
export function estimateHeadPose(landmarks, isMirrored = true) {
  if (!landmarks || landmarks.length < 455) {
    return { yaw: 0, pitch: 0, roll: 0 }
  }

  const noseTip = landmarks[1]
  const forehead = landmarks[10]
  const chin = landmarks[152]
  const leftEyeOuter = landmarks[33]
  const rightEyeOuter = landmarks[263]
  const leftCheek = landmarks[234]
  const rightCheek = landmarks[454]

  const faceWidth = Math.max(Math.abs(rightCheek.x - leftCheek.x), 0.001)
  const faceHeight = Math.max(Math.abs(chin.y - forehead.y), 0.001)

  const midCheekX = (leftCheek.x + rightCheek.x) / 2
  // Raw yaw: positive when nose moves toward image-right
  const rawYaw = (noseTip.x - midCheekX) / (faceWidth * 0.5)
  const yaw = isMirrored ? -rawYaw : rawYaw

  const eyeMidY = (leftEyeOuter.y + rightEyeOuter.y) / 2
  const verticalSpan = Math.max(chin.y - eyeMidY, 0.001)
  // Neutral nose-tip ratio between eyes and chin is ~0.46; lower ratio = head tilted up
  const noseRatio = (noseTip.y - eyeMidY) / verticalSpan
  const pitch = (0.46 - noseRatio) * 2.2

  const dx = rightEyeOuter.x - leftEyeOuter.x
  const dy = rightEyeOuter.y - leftEyeOuter.y
  const roll = (Math.atan2(dy, dx) * 180) / Math.PI

  // Suppress false roll if faceHeight is tiny
  void faceHeight

  return { yaw, pitch, roll }
}

/**
 * Evaluates face count, framing, distance, centering, and head tilt.
 */
export function evaluateFacePosition(faceLandmarksList, isMirrored = true) {
  const faceCount = faceLandmarksList?.length || 0

  if (faceCount === 0) {
    return {
      faceCount: 0,
      isPositioned: false,
      instruction: "Position your face inside the frame.",
      pose: { yaw: 0, pitch: 0, roll: 0 },
      size: { width: 0, height: 0 },
    }
  }

  if (faceCount > 1) {
    return {
      faceCount,
      isPositioned: false,
      instruction: "One face at a time.",
      pose: { yaw: 0, pitch: 0, roll: 0 },
      size: { width: 0, height: 0 },
    }
  }

  const landmarks = faceLandmarksList[0]
  let minX = 1
  let maxX = 0
  let minY = 1
  let maxY = 0

  for (const point of landmarks) {
    if (point.x < minX) minX = point.x
    if (point.x > maxX) maxX = point.x
    if (point.y < minY) minY = point.y
    if (point.y > maxY) maxY = point.y
  }

  const width = maxX - minX
  const height = maxY - minY
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  const pose = estimateHeadPose(landmarks, isMirrored)
  const size = { width, height }

  if (minX < 0.02 || maxX > 0.98 || minY < 0.02 || maxY > 0.98) {
    return {
      faceCount: 1,
      isPositioned: false,
      instruction: "Position your face inside the frame.",
      pose,
      size,
    }
  }

  if (width > 0.75 || height > 0.85) {
    return {
      faceCount: 1,
      isPositioned: false,
      instruction: "Move a little farther away.",
      pose,
      size,
    }
  }

  if (width < 0.18 || height < 0.22) {
    return {
      faceCount: 1,
      isPositioned: false,
      instruction: "Move closer.",
      pose,
      size,
    }
  }

  if (Math.abs(centerX - 0.5) > 0.22 || Math.abs(centerY - 0.5) > 0.20) {
    return {
      faceCount: 1,
      isPositioned: false,
      instruction: "Center your face.",
      pose,
      size,
    }
  }

  if (Math.abs(pose.roll) > 18) {
    return {
      faceCount: 1,
      isPositioned: false,
      instruction: "Keep your head straight.",
      pose,
      size,
    }
  }

  return {
    faceCount: 1,
    isPositioned: true,
    instruction: "Face positioned correctly.",
    pose,
    size,
  }
}

/**
 * Checks whether the current head pose/size satisfies the given liveness step.
 */
export function isPoseMatchingStep(stepId, pose, size = { width: 0, height: 0 }) {
  if (!pose) return false
  const { yaw, roll } = pose
  const isStraightRoll = Math.abs(roll) <= 18

  switch (stepId) {
    case "move_closer":
      return size.width >= 0.23 && size.height >= 0.27 && isStraightRoll
    case "turn_left":
      return yaw <= -0.36 && isStraightRoll
    case "turn_right":
      return yaw >= 0.36 && isStraightRoll
    default:
      return false
  }
}
