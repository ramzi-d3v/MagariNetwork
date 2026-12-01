"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ChevronRight, ChevronsLeft, ChevronsRight, CarFront, CalendarDays, LayoutDashboard, Settings2, UsersRound } from "lucide-react"

const navigation = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/cars", label: "Fleet", icon: CarFront },
  { href: "/admin/bookings", label: "Rentals", icon: CalendarDays },
  { href: "/admin/clients", label: "Clients", icon: UsersRound },
  { href: "/admin/settings", label: "Settings", icon: Settings2 },
]

export default function AdminLayout({ children }) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("admin-sidebar-collapsed") === "true")
  }, [])

  const toggleSidebar = () => setCollapsed((value) => {
    window.localStorage.setItem("admin-sidebar-collapsed", String(!value))
    return !value
  })

  const current = navigation.find(({ href }) => href === pathname) ||
    navigation.find(({ href }) => href !== "/admin" && pathname.startsWith(`${href}/`)) ||
    navigation[0]

  return (
    <div className="min-h-screen bg-[#f8faf7] md:flex">
      <aside className={`border-b bg-white px-3 py-3 transition-[width] md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-r md:py-5 ${collapsed ? "md:w-[76px]" : "md:w-60"}`}>
        <div className={`mb-5 flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
        <Link href="/admin" title="Magari Network" className="flex items-center gap-2 px-2 text-lg font-semibold">
          {!collapsed && <span className="hidden md:inline">Magari Network</span>}
        </Link>
        {!collapsed && <span className="text-sm font-semibold md:hidden">Magari Network</span>}
        </div>
        {!collapsed && <p className="mb-2 hidden px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground md:block">Workspace</p>}
        <nav className={`flex gap-1 overflow-x-auto ${collapsed ? "md:flex-col" : "md:flex-col"}`}>
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active ? "bg-gray-100 font-medium text-gray-950" : "text-muted-foreground hover:bg-gray-50 hover:text-gray-950"
                }`}
              >
                <Icon className="size-4" />
                {!collapsed && <span className="hidden md:inline">{label}</span>}
                {!collapsed && <span className="md:hidden">{label}</span>}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto hidden border-t pt-4 md:block">
          {!collapsed && <Link href="/" className="px-3 text-sm text-muted-foreground hover:text-foreground">View website</Link>}
        </div>
      </aside>
      <main className="min-w-0 flex-1 md:h-screen md:overflow-y-auto">
        <div className="min-h-full">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-[#f8faf7]/95 px-4 backdrop-blur md:px-8">
            <button type="button" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-gray-100 hover:text-foreground">
              {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
              <Link href="/admin" className="text-muted-foreground hover:text-foreground">Dashboard</Link>
              {current.href !== "/admin" && (
                <>
                  <ChevronRight className="size-4 text-muted-foreground" />
                  <span className="font-medium">{current.label}</span>
                </>
              )}
            </nav>
          </header>
          {children}
        </div>
      </main>
    </div>
  )
}
