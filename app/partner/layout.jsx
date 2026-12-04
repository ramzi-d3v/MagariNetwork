"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowUpRight, CarFront, ChevronDown, LayoutDashboard, LogOut, ShieldAlert, ShieldCheck, UserRound } from "lucide-react"
import { doc, onSnapshot } from "firebase/firestore"
import { useAuth } from "@/firebase/AuthContext"
import { db } from "@/firebase/firebaseInit"
import { PARTNER_DOCUMENT_VERIFICATION_ENABLED } from "@/lib/feature-flags"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export default function PartnerLayout({ children }) {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isPartner, isAdmin, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [kycVerification, setKycVerification] = useState(null)
  const [kycLoading, setKycLoading] = useState(true)
  const partner = isPartner()
  const admin = isAdmin()

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || (!partner && !admin))) {
      router.replace("/login")
    }
  }, [authUser, isFetchingAuthUser, partner, admin, router])

  useEffect(() => {
    if (!authUser?.uid || !db || !PARTNER_DOCUMENT_VERIFICATION_ENABLED || admin) {
      setKycLoading(false)
      return
    }
    return onSnapshot(doc(db, "partnerVerifications", authUser.uid), (snapshot) => {
      setKycVerification(snapshot.exists() ? snapshot.data() : null)
      setKycLoading(false)
    }, () => {
      setKycLoading(false)
    })
  }, [authUser?.uid, admin])

  if (isFetchingAuthUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8faf7]">
        <div className="size-8 animate-spin rounded-full border-b-2 border-gray-800" />
      </div>
    )
  }

  if (!authUser || (!partner && !admin)) {
    return null
  }

  const handleLogout = async () => {
    setMenuOpen(false)
    await logout()
    router.replace("/login")
  }

  const initial = (authUser.displayName?.[0] || authUser.email?.[0] || "P").toUpperCase()
  const showKycBanner = !kycLoading && PARTNER_DOCUMENT_VERIFICATION_ENABLED && !admin && kycVerification?.status !== "approved"
  const kycStatus = kycVerification?.status || "not_submitted"

  return (
    <div className="min-h-screen bg-[#f8faf7] text-foreground">
      {showKycBanner && (
        <div
          role="status"
          className={`border-b px-4 py-2 text-xs md:px-8 ${
            kycStatus === "rejected"
              ? "border-red-200/80 bg-red-50/75 text-red-900"
              : kycStatus === "submitted"
                ? "border-amber-200/80 bg-amber-50/75 text-amber-900"
                : "border-[#dfe8d7] bg-[#eef3e9]/80 text-[#3c5229]"
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {kycStatus === "rejected" ? (
                <ShieldAlert className="size-3.5 shrink-0 text-red-600" />
              ) : (
                <ShieldCheck className="size-3.5 shrink-0" />
              )}
              <p className="font-medium">
                {kycStatus === "rejected"
                  ? `KYC verification declined${kycVerification?.reviewNote ? `: ${kycVerification.reviewNote}` : " — please review and resubmit."}`
                  : kycStatus === "submitted"
                    ? "KYC verification under review — you can create and edit draft cars while waiting."
                    : "Complete KYC verification to send car proposals for approval."}
              </p>
            </div>
            {kycStatus !== "submitted" && (
              <Link
                href="/partner?kyc=1"
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  kycStatus === "rejected"
                    ? "border border-red-200 bg-white text-red-700 hover:bg-red-50"
                    : "bg-[#71855d] text-white hover:bg-[#61744f]"
                }`}
              >
                {kycStatus === "rejected" ? "Retake KYC" : "Verify KYC"}
              </Link>
            )}
          </div>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
          <Link href="/partner" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#71855d] text-white">
              <CarFront className="size-4" />
            </span>
            <span>Magari Partner</span>
          </Link>

          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="flex items-center gap-2.5 rounded-full border border-border/70 bg-white py-1 pl-1 pr-2.5 text-left transition-colors hover:bg-muted/50"
              >
                <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eef3e9] text-xs font-semibold text-[#55713e]">
                  {authUser.profilePicture ? (
                    <img src={authUser.profilePicture} alt="" className="size-full object-cover" />
                  ) : (
                    initial
                  )}
                </span>
                <span className="hidden max-w-[140px] truncate text-xs font-medium sm:inline">
                  {authUser.displayName || authUser.email}
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-60 p-1.5">
              <div className="border-b px-2.5 py-2">
                <p className="truncate text-xs font-semibold text-foreground">
                  {authUser.displayName || "Partner account"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">{authUser.email}</p>
              </div>
              <div className="py-1">
                <Link
                  href="/account"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-muted"
                >
                  <UserRound className="size-3.5 text-muted-foreground" />
                  Client profile
                </Link>
                {admin && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-muted"
                  >
                    <LayoutDashboard className="size-3.5 text-muted-foreground" />
                    Admin dashboard
                  </Link>
                )}
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-muted"
                >
                  <ArrowUpRight className="size-3.5 text-muted-foreground" />
                  Website
                </Link>
              </div>
              <div className="border-t pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-destructive transition-colors hover:bg-destructive/10"
                >
                  <LogOut className="size-3.5" />
                  Sign out
                </button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
