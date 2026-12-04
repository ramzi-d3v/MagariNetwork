"use client"

import { usePathname } from "next/navigation"
import Navbar from "@/components/Navbar"
import Footer from "@/components/Footer"

export default function SiteChrome({ children }) {
  const pathname = usePathname()
  if (pathname === "/login" || pathname === "/signup" || pathname.startsWith("/admin") || pathname.startsWith("/partner")) return children

  return (
    <>
      <Navbar />
      {children}
      <div className="print:hidden"><Footer /></div>
    </>
  )
}
