"use client"

import { useEffect, useState } from "react"
import { collection, onSnapshot, query } from "firebase/firestore"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { db } from "@/firebase/firebaseInit"
import { createDocument, deleteDocument, updateDocument } from "@/firebase/databaseOperations"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"

export default function PaymentMethodSettings() {
  const [methods, setMethods] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [name, setName] = useState("")
  const [number, setNumber] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)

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
    setError("")
    setEditId(method?.id || null)
    setName(method?.name || "")
    setNumber(method?.number || "")
    setIsActive(method?.isActive !== false)
    setDialogOpen(true)
  }

  const saveMethod = async (event) => {
    event.preventDefault()
    const cleanName = name.trim()
    const cleanNumber = number.trim()
    if (!cleanName) {
      setError("Enter a payment method name.")
      return
    }
    if (!cleanNumber) {
      setError("Enter the payment number or account number.")
      return
    }
    if (methods.some((method) => method.name?.toLowerCase() === cleanName.toLowerCase() && method.id !== editId)) {
      setError("A payment method with this name already exists.")
      return
    }

    setSaving(true)
    setError("")
    try {
      const result = editId
        ? await updateDocument("paymentMethods", editId, { name: cleanName, number: cleanNumber, isActive })
        : await createDocument({ name: cleanName, number: cleanNumber, isActive }, "paymentMethods")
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
    if (!window.confirm(`Delete the "${method.name}" payment method?`)) return
    const result = await deleteDocument("paymentMethods", method.id)
    if (!result.success) {
      toast.error("Could not delete the payment method.")
      return
    }
    toast.success("Payment method deleted")
  }

  const toggleMethod = async (method, active) => {
    const result = await updateDocument("paymentMethods", method.id, { isActive: active })
    if (!result.success) {
      toast.error("Could not update the payment method.")
    }
  }

  return (
    <>
      <section className="space-y-3">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Payment methods ({methods.length})</h2>
            <p className="mt-1 text-xs text-muted-foreground">Active methods and payment numbers are available during rental requests.</p>
          </div>
          <Button onClick={() => openDialog()} size="sm" className="shrink-0 gap-2"><Plus className="size-4" />Add method</Button>
        </header>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {loading ? (
          <p className="border-y py-6 text-sm text-muted-foreground">Loading payment methods…</p>
        ) : methods.length === 0 ? (
          <p className="border-y py-6 text-sm text-muted-foreground">No payment methods yet. Add one for renters to select.</p>
        ) : (
          <div className="border-t">
            {methods
              .slice()
              .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
              .map((method) => (
                <div key={method.id} className="flex items-center justify-between gap-3 border-b py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{method.name}</p>
                      <Badge variant={method.isActive === false ? "secondary" : "outline"} className="shrink-0 text-[10px]">
                        {method.isActive === false ? "Hidden" : "Active"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{method.number || "Payment number not set"}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Switch
                      checked={method.isActive !== false}
                      onCheckedChange={(active) => toggleMethod(method, active)}
                      aria-label={`${method.isActive === false ? "Activate" : "Hide"} ${method.name}`}
                    />
                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${method.name}`} onClick={() => openDialog(method)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${method.name}`} onClick={() => removeMethod(method)}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit payment method" : "Add payment method"}</DialogTitle>
            <DialogDescription>Renters will see the method and number on their rental request and invoice.</DialogDescription>
          </DialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <form id="payment-method-form" onSubmit={saveMethod} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="payment-method-name">Method name</Label>
              <Input id="payment-method-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Mobile money" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-method-number">Payment number / account number</Label>
              <Input id="payment-method-number" value={number} onChange={(event) => setNumber(event.target.value)} placeholder="+255 7XX XXX XXX" required />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="payment-method-active">Active</Label>
                <p className="text-xs text-muted-foreground">Renters can choose active methods.</p>
              </div>
              <Switch id="payment-method-active" checked={isActive} onCheckedChange={setIsActive} />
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
