"use client"

import { useEffect, useRef, useState } from "react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
import { PAYMENT_PROVIDERS, getPaymentProvider } from "@/lib/payment-methods"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

const OTP_LENGTH = 10

function toOtpSlots(value = "") {
  const digits = String(value).replace(/\D/g, "").slice(0, OTP_LENGTH).split("")
  return Array.from({ length: OTP_LENGTH }, (_, index) => digits[index] || "")
}

export default function PaymentMethodSettings() {
  const [methods, setMethods] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [provider, setProvider] = useState(PAYMENT_PROVIDERS[0].id)
  const [name, setName] = useState("")
  const [numberSlots, setNumberSlots] = useState(() => Array(OTP_LENGTH).fill(""))
  const [saving, setSaving] = useState(false)
  const slotRefs = useRef([])

  useEffect(() => {
    if (!db) {
      setError("Firebase is not configured.")
      setLoading(false)
      return
    }

    return onSnapshot(query(collection(db, "paymentMethods")), (snapshot) => {
      setMethods(snapshot.docs.map((methodDoc) => ({ id: methodDoc.id, ...methodDoc.data() })))
      setLoading(false)
      setError("")
    }, (snapshotError) => {
      console.error("[PaymentMethodSettings] Unable to load payment methods:", snapshotError)
      setError("Could not load payment methods. Check Firestore permissions.")
      setLoading(false)
    })
  }, [])

  const openDialog = (method = null) => {
    const resolvedProvider = getPaymentProvider(method)
    setError("")
    setEditId(method?.id || null)
    setProvider(resolvedProvider?.id || PAYMENT_PROVIDERS[0].id)
    setName(method?.name || "")
    setNumberSlots(toOtpSlots(method?.number || ""))
    setDialogOpen(true)
  }

  const handleSlotChange = (index, rawValue) => {
    const digits = rawValue.replace(/\D/g, "")
    if (!digits) {
      setNumberSlots((prev) => {
        const next = [...prev]
        next[index] = ""
        return next
      })
      return
    }

    setNumberSlots((prev) => {
      const next = [...prev]
      for (let offset = 0; offset < digits.length && index + offset < OTP_LENGTH; offset += 1) {
        next[index + offset] = digits[offset]
      }
      return next
    })

    const nextIndex = Math.min(index + digits.length, OTP_LENGTH - 1)
    slotRefs.current[nextIndex]?.focus()
  }

  const handleSlotKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      if (numberSlots[index]) {
        event.preventDefault()
        setNumberSlots((prev) => {
          const next = [...prev]
          next[index] = ""
          return next
        })
      } else if (index > 0) {
        event.preventDefault()
        setNumberSlots((prev) => {
          const next = [...prev]
          next[index - 1] = ""
          return next
        })
        slotRefs.current[index - 1]?.focus()
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault()
      slotRefs.current[index - 1]?.focus()
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault()
      slotRefs.current[index + 1]?.focus()
    }
  }

  const handleSlotPaste = (index, event) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "")
    if (!pasted) return
    event.preventDefault()
    const startIndex = pasted.length >= OTP_LENGTH ? 0 : index
    setNumberSlots((prev) => {
      const next = [...prev]
      for (let offset = 0; offset < pasted.length && startIndex + offset < OTP_LENGTH; offset += 1) {
        next[startIndex + offset] = pasted[offset]
      }
      return next
    })
    const focusIndex = Math.min(startIndex + pasted.length, OTP_LENGTH - 1)
    slotRefs.current[focusIndex]?.focus()
  }

  const saveMethod = async (event) => {
    event.preventDefault()
    const selectedProvider = PAYMENT_PROVIDERS.find((item) => item.id === provider)
    const cleanName = name.trim()
    const cleanNumber = numberSlots.join("").trim()

    if (!selectedProvider) {
      setError("Select a payment method provider.")
      return
    }
    if (!cleanName) {
      setError("Enter the account or recipient name.")
      return
    }
    if (!cleanNumber) {
      setError("Enter the payment number.")
      return
    }
    if (
      methods.some(
        (method) =>
          (getPaymentProvider(method)?.id || "") === selectedProvider.id &&
          method.number?.trim() === cleanNumber &&
          method.id !== editId,
      )
    ) {
      setError("This payment number is already added for this provider.")
      return
    }

    setSaving(true)
    setError("")
    const payload = {
      provider: selectedProvider.id,
      providerLabel: selectedProvider.label,
      logo: selectedProvider.logo,
      name: cleanName,
      number: cleanNumber,
      isActive: true,
    }

    try {
      const result = editId
        ? await updateDocument("paymentMethods", editId, payload)
        : await createDocument(payload, "paymentMethods")
      if (!result.success) throw result.error || new Error("Unable to save payment method.")
      toast.success(editId ? "Payment method updated" : "Payment method added")
      setDialogOpen(false)
    } catch (saveError) {
      console.error("[PaymentMethodSettings] Unable to save payment method:", saveError)
      setError("Could not save this payment method. Check your permissions and try again.")
    } finally {
      setSaving(false)
    }
  }

  const removeMethod = async (method) => {
    if (!window.confirm(`Delete "${method.name}" (${method.number})?`)) return
    const result = await deleteDocument("paymentMethods", method.id)
    if (!result.success) {
      toast.error("Could not delete the payment method.")
      return
    }
    toast.success("Payment method deleted")
  }

  return (
    <>
      <section className="space-y-3">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Payment methods ({methods.length})</h2>
            <p className="mt-1 text-xs text-muted-foreground">Added payment methods and numbers are available during rental requests.</p>
          </div>
          <Button onClick={() => openDialog()} size="sm" className="shrink-0 gap-2"><Plus className="size-4" />Add method</Button>
        </header>
        {error && !dialogOpen && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {loading ? (
          <p className="border-y py-6 text-sm text-muted-foreground">Loading payment methods…</p>
        ) : methods.length === 0 ? (
          <p className="border-y py-6 text-sm text-muted-foreground">No payment methods yet. Add one for renters to select.</p>
        ) : (
          <div className="border-t">
            {methods
              .slice()
              .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
              .map((method) => {
                const providerInfo = getPaymentProvider(method)
                return (
                  <div key={method.id} className="flex items-center justify-between gap-3 border-b py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {providerInfo?.logo && (
                        <img
                          src={providerInfo.logo}
                          alt={providerInfo.label || method.name}
                          className="h-9 w-14 shrink-0 rounded border bg-white object-contain p-1"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{method.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{method.number || "Payment number not set"}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${method.name}`} onClick={() => openDialog(method)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${method.name}`} onClick={() => removeMethod(method)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                )
              })}
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit payment method" : "Add payment method"}</DialogTitle>
            <DialogDescription>Select the payment method logo, then enter the name and number.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="payment-method-form" onSubmit={saveMethod} className="space-y-4">
            <div className="space-y-2">
              <Label>Payment method</Label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_PROVIDERS.map((item) => {
                  const selected = provider === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setProvider(item.id)}
                      aria-label={item.label}
                      aria-pressed={selected}
                      className={`flex h-14 items-center justify-center rounded-lg border bg-white p-2 transition ${
                        selected
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-border hover:border-foreground/30"
                      }`}
                    >
                      <img src={item.logo} alt={item.label} className="h-9 w-full object-contain" />
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-method-name">Name</Label>
              <Input id="payment-method-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-number-slot-0">Payment number</Label>
              <div className="grid grid-cols-10 gap-1 sm:gap-1.5" role="group" aria-label="Payment number">
                {numberSlots.map((digit, index) => (
                  <input
                    key={index}
                    id={index === 0 ? "payment-number-slot-0" : undefined}
                    ref={(el) => {
                      slotRefs.current[index] = el
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(event) => handleSlotChange(index, event.target.value)}
                    onKeyDown={(event) => handleSlotKeyDown(index, event)}
                    onPaste={(event) => handleSlotPaste(index, event)}
                    aria-label={`Digit ${index + 1}`}
                    className="h-10 w-full rounded-md border border-input bg-background text-center text-sm font-medium shadow-xs outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                ))}
              </div>
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" form="payment-method-form" disabled={saving}>
              {saving ? "Saving..." : editId ? "Save changes" : "Add method"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
