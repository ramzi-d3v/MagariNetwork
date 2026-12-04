"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArrowUpRight,
  CalendarDays,
  CarFront,
  ChevronRight,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Plus,
  Settings2,
  UsersRound,
  X,
} from "lucide-react"
import { useAuth } from "@/firebase/AuthContext"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const navigation = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/cars", label: "Fleet", icon: CarFront },
  { href: "/admin/bookings", label: "Rentals", icon: CalendarDays },
  { href: "/admin/clients", label: "Clients & Partners", icon: UsersRound },
  { href: "/admin/settings", label: "Settings", icon: Settings2 },
]

function isRouteActive(pathname, href) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))
}

function getInitials(name, email) {
  const source = (name || email || "A").trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

function NavItem({ item, active, collapsed, onNavigate }) {
  const Icon = item.icon
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-2.5 rounded-lg text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40",
        collapsed ? "justify-center px-0" : "px-2.5",
        active
          ? "bg-[#eef3e9]/90 font-medium text-[#3b4d2e]"
          : "text-muted-foreground hover:bg-neutral-100/80 hover:text-foreground"
      )}
    >
      <Icon
        className={cn(
          "size-[17px] shrink-0 transition-colors",
          active ? "text-[#5f744d]" : "text-muted-foreground/80 group-hover:text-foreground"
        )}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && active && (
        <span className="ml-auto size-1.5 rounded-full bg-[#71855d]" aria-hidden="true" />
      )}
    </Link>
  )

  if (!collapsed) return link

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  )
}

function SiderBody({ pathname, collapsed, authUser, onNavigate, onCloseMobile }) {
  const initials = getInitials(authUser?.displayName, authUser?.email)
  const displayName = authUser?.displayName || "Workspace Admin"
  const displayEmail = authUser?.email || ""

  return (
    <>
      <div
        className={cn(
          "flex h-13 shrink-0 items-center border-b border-border/50 px-3",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/admin"
          onClick={onNavigate}
          aria-label="Magari Network Workspace"
          className="flex items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[#d6e2cc] bg-[#eef3e9] text-xs font-semibold tracking-tight text-[#4f613f]">
            M
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-none">
              <span className="text-[13.5px] font-semibold tracking-tight text-foreground">
                Magari
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">Workspace</span>
            </span>
          )}
        </Link>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-neutral-100 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto px-2.5 py-4">
        <div className="mb-4">
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/admin/cars"
                  onClick={onNavigate}
                  aria-label="Add car listing"
                  className="flex h-9 items-center justify-center rounded-lg bg-[#71855d] text-white transition-colors hover:bg-[#61744f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
                >
                  <Plus className="size-[17px]" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={10}>Add car listing</TooltipContent>
            </Tooltip>
          ) : (
            <Link
              href="/admin/cars"
              onClick={onNavigate}
              className="flex h-10 items-center gap-2 rounded-lg bg-[#71855d] px-3 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#61744f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
            >
              <Plus className="size-4" />
              <span>Add car listing</span>
            </Link>
          )}
        </div>
        {!collapsed && (
          <p className="mb-1.5 px-2.5 text-[11px] font-medium tracking-wider text-muted-foreground/70 uppercase">
            Menu
          </p>
        )}
        <nav aria-label="Workspace navigation" className="flex flex-col gap-1">
          {navigation.map((item) => (
            <NavItem
              key={item.href}
              item={item}
              active={isRouteActive(pathname, item.href)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </nav>
      </div>

      <div className="mt-auto border-t border-border/50 p-2.5 space-y-1.5">
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/"
                onClick={onNavigate}
                aria-label="View website"
                className="flex h-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-neutral-100/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
              >
                <ArrowUpRight className="size-[17px]" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10}>
              View website
            </TooltipContent>
          </Tooltip>
        ) : (
          <Link
            href="/"
            onClick={onNavigate}
            className="flex h-9 items-center justify-between rounded-lg px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-neutral-100/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40"
          >
            <span>View website</span>
            <ArrowUpRight className="size-3.5 opacity-70" />
          </Link>
        )}

        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg py-1.5",
            collapsed ? "justify-center px-0" : "px-2"
          )}
        >
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-medium text-neutral-700"
          >
            {initials}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium leading-tight text-foreground">
                {displayName}
              </p>
              {displayEmail && (
                <p className="truncate text-[11px] leading-tight text-muted-foreground">
                  {displayEmail}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

export default function AdminLayout({ children }) {
  const pathname = usePathname()
  const { authUser } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const dialogRef = useRef(null)
  const scrollerRef = useRef(null)
  const sheetRef = useRef(null)

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("admin-sidebar-collapsed") === "true")
  }, [])

  const toggleSidebar = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      window.localStorage.setItem("admin-sidebar-collapsed", String(next))
      return next
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        const tag = event.target?.tagName
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) {
          return
        }
        event.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [toggleSidebar])

  const openDrawer = useCallback(async () => {
    const dialog = dialogRef.current
    const scroller = scrollerRef.current
    if (!dialog || !scroller || dialog.open) return

    dialog.showModal()

    if (!CSS.supports("scroll-initial-target", "nearest")) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" })
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
    }

    scroller.scrollTo({ left: 0, behavior: "auto" })
  }, [])

  const closeDrawer = useCallback(() => {
    const dialog = dialogRef.current
    const scroller = scrollerRef.current
    if (!dialog?.open || !scroller) return
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" })
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    const scroller = scrollerRef.current
    const sheet = sheetRef.current
    if (!dialog || !scroller || !sheet) return

    const visibleThreshold = 1 / Math.max(window.innerWidth, 1)
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (!entry) return
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close()
          setDrawerOpen(false)
        } else if (entry.intersectionRatio === 1) {
          setDrawerOpen(true)
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    )
    observer.observe(sheet)

    const supportsTimeline = CSS.supports("animation-timeline: scroll()")
    const onScroll = () => {
      const width = sheet.offsetWidth || 1
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width))
      dialog.style.setProperty("--drawer-backdrop", String(ratio))
    }
    if (!supportsTimeline) {
      scroller.addEventListener("scroll", onScroll, { passive: true })
    }

    const onCancel = (event) => {
      if (event.cancelable) {
        event.preventDefault()
        closeDrawer()
      }
    }
    dialog.addEventListener("cancel", onCancel)

    return () => {
      observer.disconnect()
      if (!supportsTimeline) scroller.removeEventListener("scroll", onScroll)
      dialog.removeEventListener("cancel", onCancel)
    }
  }, [closeDrawer])

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    const handleResize = () => {
      if (media.matches && dialogRef.current?.open) {
        dialogRef.current.close()
        setDrawerOpen(false)
      }
    }
    media.addEventListener("change", handleResize)
    return () => media.removeEventListener("change", handleResize)
  }, [])

  const current =
    navigation.find(({ href }) => isRouteActive(pathname, href)) || navigation[0]

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-[#eef2ea] md:flex md:h-screen md:overflow-hidden md:p-2.5 md:gap-2.5">
        {/* Desktop Sider */}
        <aside
          aria-label="Sidebar"
          className={cn(
            "hidden shrink-0 flex-col rounded-2xl border border-white/60 bg-white/80 backdrop-blur-xs transition-[width] duration-200 ease-out md:flex md:h-full",
            collapsed ? "md:w-[68px]" : "md:w-[232px]"
          )}
        >
          <SiderBody
            pathname={pathname}
            collapsed={collapsed}
            authUser={authUser}
          />
        </aside>

        {/* Mobile Navigation Drawer */}
        <dialog
          ref={dialogRef}
          id="admin-mobile-drawer"
          aria-label="Workspace navigation"
          onClick={(event) => {
            if (sheetRef.current && !sheetRef.current.contains(event.target)) {
              closeDrawer()
            }
          }}
          className="admin-drawer md:hidden"
        >
          <div ref={scrollerRef} className="admin-drawer-scroller">
            <div
              ref={sheetRef}
              className="admin-drawer-sheet border-r border-border/60 bg-white shadow-xl"
            >
              <SiderBody
                pathname={pathname}
                collapsed={false}
                authUser={authUser}
                onNavigate={closeDrawer}
                onCloseMobile={closeDrawer}
              />
            </div>
          </div>
        </dialog>

        {/* Main Workspace Shell */}
        <main className="min-w-0 flex-1 bg-[#f8faf7] md:h-full md:overflow-y-auto md:rounded-2xl md:border md:border-border/60 md:shadow-xs">
          <div className="min-h-full">
            <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-3 border-b border-border/60 bg-[#f8faf7]/90 px-4 backdrop-blur-md md:px-8">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={openDrawer}
                  aria-label="Open navigation"
                  aria-expanded={drawerOpen}
                  aria-controls="admin-mobile-drawer"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-neutral-200/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40 md:hidden"
                >
                  <Menu className="size-4" />
                </button>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={toggleSidebar}
                      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                      className="hidden size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-neutral-200/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71855d]/40 md:flex"
                    >
                      <PanelLeft className="size-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    {collapsed ? "Expand sidebar" : "Collapse sidebar"} (⌘B)
                  </TooltipContent>
                </Tooltip>

                <span className="h-4 w-px bg-border/70" aria-hidden="true" />

                <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
                  <Link
                    href="/admin"
                    className={cn(
                      "truncate transition-colors hover:text-foreground",
                      current.href === "/admin"
                        ? "font-medium text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    Dashboard
                  </Link>
                  {current.href !== "/admin" && (
                    <>
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" />
                      <span className="truncate font-medium text-foreground" aria-current="page">
                        {current.label}
                      </span>
                    </>
                  )}
                </nav>
              </div>

              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-neutral-200/50 hover:text-foreground md:hidden"
              >
                <span>Site</span>
                <ArrowUpRight className="size-3.5" />
              </Link>
            </header>

            {children}
          </div>
        </main>
      </div>
    </TooltipProvider>
  )
}
