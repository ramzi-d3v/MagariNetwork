"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { ArrowUpRight, CarFront, LogOut } from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { Button } from "@/components/ui/button"
import PartnerVerificationGate from "@/components/PartnerVerificationGate"
import { PARTNER_DOCUMENT_VERIFICATION_ENABLED } from "@/lib/feature-flags"

export default function PartnerLayout({ children }) {
  const router = useRouter()
  const { authUser, isFetchingAuthUser, isPartner, isAdmin, logout } = useAuth()
  const partner = isPartner()
  const admin = isAdmin()

  useEffect(() => {
    if (!isFetchingAuthUser && (!authUser || (!partner && !admin))) {
      router.replace("/login")
    }
  }, [authUser, isFetchingAuthUser, partner, admin, router])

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
    await logout()
    router.replace("/login")
  }

  return (
    <div className="min-h-screen bg-[#f8faf7] text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3">
            <Link href="/partner" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#71855d] text-white">
                <CarFront className="size-4" />
              </span>
              <span>Magari Partner</span>
            </Link>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              · {authUser.displayName || authUser.email}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {admin && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin">Admin</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/">
                Website <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={handleLogout}>
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>
      <main>
        {PARTNER_DOCUMENT_VERIFICATION_ENABLED && partner && !admin
          ? <PartnerVerificationGate uid={authUser.uid}>{children}</PartnerVerificationGate>
          : children}
      </main>
    </div>
  )
}
