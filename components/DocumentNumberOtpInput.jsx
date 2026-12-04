"use client"

import { useRef } from "react"

export function requiresBackSide(documentType) {
  if (typeof documentType?.requiresBackSide === "boolean") {
    return documentType.requiresBackSide
  }
  const name = documentType?.name || ""
  if (/passport/i.test(name)) return false
  return true
}

export function getDocumentNumberLength(documentType) {
  const configured = Number(documentType?.numberLength)
  if (Number.isInteger(configured) && configured >= 4 && configured <= 24) {
    return configured
  }
  const name = documentType?.name || ""
  if (/national|nida|nin/i.test(name)) return 20
  if (/passport/i.test(name)) return 9
  if (/licen[cs]e|driver|driving/i.test(name)) return 10
  return 10
}

function normalizeChars(raw = "") {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "")
}

export default function DocumentNumberOtpInput({
  id = "document-number",
  length = 10,
  value = "",
  onChange,
  disabled = false,
  label = "Document number",
}) {
  const inputsRef = useRef([])
  const normalized = normalizeChars(value).slice(0, length)
  const chars = Array.from({ length }, (_, index) => normalized[index] || "")

  const commitChars = (nextChars) => {
    onChange?.(nextChars.join(""))
  }

  const focusSlot = (index) => {
    const clamped = Math.max(0, Math.min(length - 1, index))
    inputsRef.current[clamped]?.focus()
  }

  const handleChange = (index, event) => {
    const typed = normalizeChars(event.target.value)
    if (!typed) {
      const next = [...chars]
      next[index] = ""
      commitChars(next)
      return
    }

    const next = [...chars]
    let cursor = index
    for (const ch of typed) {
      if (cursor >= length) break
      next[cursor] = ch
      cursor += 1
    }
    commitChars(next)
    focusSlot(Math.min(cursor, length - 1))
  }

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      event.preventDefault()
      const next = [...chars]
      if (next[index]) {
        next[index] = ""
        commitChars(next)
      } else if (index > 0) {
        next[index - 1] = ""
        commitChars(next)
        focusSlot(index - 1)
      }
      return
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault()
      focusSlot(index - 1)
      return
    }
    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault()
      focusSlot(index + 1)
    }
  }

  const handlePaste = (index, event) => {
    event.preventDefault()
    const pasted = normalizeChars(event.clipboardData?.getData("text") || "")
    if (!pasted) return

    const next = [...chars]
    const start = pasted.length >= length ? 0 : index
    let cursor = start
    for (const ch of pasted) {
      if (cursor >= length) break
      next[cursor] = ch
      cursor += 1
    }
    commitChars(next)
    focusSlot(Math.min(cursor, length - 1))
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {chars.map((char, index) => (
        <input
          key={index}
          ref={(element) => {
            inputsRef.current[index] = element
          }}
          id={index === 0 ? id : `${id}-${index}`}
          type="text"
          inputMode="text"
          maxLength={1}
          autoComplete="off"
          aria-label={`${label} character ${index + 1} of ${length}`}
          value={char}
          disabled={disabled}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.target.select()}
          className="h-9 w-8 rounded-md border border-input bg-white text-center font-mono text-sm font-medium uppercase shadow-xs transition-[color,box-shadow,border-color] outline-none focus:border-[#71855d] focus:ring-2 focus:ring-[#71855d]/25 disabled:cursor-not-allowed disabled:opacity-50"
        />
      ))}
    </div>
  )
}
