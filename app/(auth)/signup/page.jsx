"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Eye, EyeOff } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { getRoleHomePath } from "@/lib/role-redirect"
import { sendEmailNotification } from "@/lib/email/client"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function SignUpPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isPartnerPreset = searchParams.get("role") === "partner"
  const rawNext = searchParams.get("next") || ""
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : ""
  const { authUser, isFetchingAuthUser, signUp, signInWithGoogle, error } = useAuth()
  const [form, setForm] = useState({ displayName: "", email: "", password: "", confirmPassword: "", phoneNumber: "" })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [localError, setLocalError] = useState("")

  useEffect(() => {
    if (!isFetchingAuthUser && authUser) {
      router.replace(safeNext || getRoleHomePath(authUser))
    }
  }, [authUser, isFetchingAuthUser, router, safeNext])

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLocalError("")
    const cleanPhoneDigits = form.phoneNumber.replace(/\D/g, "")
    if (!cleanPhoneDigits) {
      setLocalError("Enter your phone number.")
      return
    }
    if (form.password !== form.confirmPassword) {
      setLocalError("Passwords do not match.")
      return
    }
    if (form.password.length < 6) {
      setLocalError("Password must be at least 6 characters.")
      return
    }
    setLoading(true)
    try {
      const roleData = isPartnerPreset ? { role: "partner", roles: ["partner"] } : {}
      const profile = await signUp(form.email, form.password, form.displayName, {
        phoneNumber: `+255${cleanPhoneDigits}`,
        ...roleData,
      })
      sendEmailNotification({
        type: "welcome",
        role: isPartnerPreset ? "partner" : "customer",
        email: form.email,
        displayName: form.displayName,
      })
      router.push(safeNext || getRoleHomePath(profile))
    } catch (err) {
      setLocalError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = async () => {
    setLocalError("")
    setLoading(true)
    try {
      const roleData = isPartnerPreset ? { role: "partner", roles: ["partner"] } : {}
      const profile = await signInWithGoogle(roleData)
      if (profile?.email) {
        sendEmailNotification({
          type: "welcome",
          role: profile.role || (isPartnerPreset ? "partner" : "customer"),
          email: profile.email,
          displayName: profile.displayName || "",
        })
      }
      router.push(safeNext || getRoleHomePath(profile))
    } catch (err) {
      setLocalError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const displayError = localError || error

  return (
    <main className="grid min-h-screen w-full bg-background text-foreground md:grid-cols-[minmax(20rem,0.42fr)_minmax(0,0.58fr)]">
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#7A9B5F] px-10 py-12 text-white md:flex lg:px-16">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-28 size-[30rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-32 size-[34rem] rounded-full bg-white/5" />

        <div className="relative">
          <p className="text-sm font-semibold tracking-wide">MAGARI NETWORK</p>
          <h1 className="mt-36 max-w-md text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">
            {isPartnerPreset ? "List your car and earn." : "Your next journey starts here."}
          </h1>
          <p className="mt-5 max-w-sm text-base leading-7 text-white/80">
            {isPartnerPreset
              ? "Create your partner account to list vehicles, set daily rates, and manage bookings in one place."
              : "Create your account to book verified cars and manage your trips in one place."}
          </p>
        </div>
      </aside>

      <section className="flex min-h-screen items-center justify-center bg-background px-6 py-12 sm:px-10 lg:px-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-sm font-semibold tracking-wide text-[#6b8953] md:hidden">MAGARI NETWORK</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              {isPartnerPreset ? "Create partner account" : "Create account"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {isPartnerPreset ? "List your car for rental on Magari." : "Start renting cars today."}
            </p>
          </div>

          {displayError && (
            <Alert variant="destructive" className="mb-5">
              <AlertDescription>{displayError}</AlertDescription>
            </Alert>
          )}

          <Button type="button" variant="outline" className="h-11 w-full" onClick={handleGoogle} disabled={loading}>
            <svg viewBox="0 0 24 24" className="mr-2 size-4" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            {loading ? "Creating account..." : "Continue with Google"}
          </Button>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">OR CREATE WITH EMAIL</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="displayName">Full name</Label>
              <Input
                id="displayName"
                name="displayName"
                autoComplete="name"
                placeholder="John Doe"
                value={form.displayName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone number</Label>
                <div className="flex h-9 w-full items-center overflow-hidden rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                  <span className="flex h-full shrink-0 items-center gap-1.5 border-r bg-muted/40 px-2.5 text-sm font-medium text-foreground select-none">
                    <span aria-hidden="true">🇹🇿</span>
                    <span>+255</span>
                  </span>
                  <input
                    id="phoneNumber"
                    name="phoneNumber"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={form.phoneNumber}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "").replace(/^255/, "")
                      setForm((current) => ({ ...current, phoneNumber: digits }))
                    }}
                    required
                    className="h-full w-full min-w-0 bg-transparent px-3 text-sm outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create password"
                    className="pr-10"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    className="pr-10"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            </div>

            <Button type="submit" className="h-11 w-full bg-[#7A9B5F] text-white hover:bg-[#6b8953]" disabled={loading}>
              {loading ? "Creating account..." : <>Create account <ArrowRight className="size-4" /></>}
            </Button>
          </form>

          <p className="mt-8 border-t border-border pt-5 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={(() => {
                const params = new URLSearchParams()
                if (isPartnerPreset) params.set("role", "partner")
                if (safeNext) params.set("next", safeNext)
                return params.size ? `/login?${params.toString()}` : "/login"
              })()}
              className="font-medium text-[#6b8953] underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
