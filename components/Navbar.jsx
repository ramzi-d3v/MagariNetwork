"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { ChevronDown, LayoutDashboard, LogOut, Menu, UserRound, X } from "lucide-react";
import { useAuth } from "@/firebase/AuthContext";
import { toast } from "sonner";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const { authUser, isFetchingAuthUser, isAdmin, isPartner, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const accountMenuRef = useRef(null);
  const isAdminUser = authUser ? isAdmin() : false;
  const isPartnerUser = authUser ? isPartner() : false;
  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/Explore", label: "Explore Cars" },
    { href: "/Explore", label: "Get Started" },
  ];

  const handleLogout = async () => {
    setAccountMenuOpen(false);
    try {
      await logout();
      router.push("/");
    } catch (logoutError) {
      console.error("[Navbar] Unable to sign out:", logoutError);
      toast.error("Unable to sign out. Please try again.");
    }
  };

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let directionStartY = lastScrollY;
    let lastDirection = null;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const direction = currentScrollY > lastScrollY ? "down" : "up";

      if (direction !== lastDirection) directionStartY = lastScrollY;
      if (currentScrollY < 80) {
        setHidden(false);
      } else if (direction === "down" && currentScrollY - directionStartY > 8) {
        setHidden(true);
      } else if (direction === "up" && directionStartY - currentScrollY > 8) {
        setHidden(false);
      }

      lastScrollY = currentScrollY;
      lastDirection = direction;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;

    const closeOnOutsideClick = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  return (
    <header className={`sticky top-0 z-50 w-full border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur-md transition-transform duration-300 sm:px-8 lg:px-12 print:hidden ${hidden ? "-translate-y-full" : "translate-y-0"}`}>
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-6">
        <Link href="/" aria-label="Magari Network home" className="shrink-0 text-lg font-semibold text-gray-800 transition-opacity hover:opacity-80 sm:text-xl">
          Magari Network
        </Link>

        <nav className="hidden items-center gap-6 text-[13px] font-medium text-neutral-600 lg:flex xl:gap-8">
          {navLinks.map((link) => {
            const active = link.href === "/" ? isHome : link.href === "/Explore" && pathname === "/Explore"
            return (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                className={`transition-colors hover:text-[#7A9B5F] ${active ? "font-semibold text-neutral-950" : ""}`}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-md text-neutral-700 hover:bg-neutral-100 lg:hidden"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          {!isFetchingAuthUser && (
            authUser ? (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  aria-label="Open account menu"
                  aria-expanded={accountMenuOpen}
                  aria-controls="account-menu"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-full p-1 transition-colors hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A9B5F]"
                >
                  <span className="flex size-9 items-center justify-center overflow-hidden rounded-full bg-[#7A9B5F] text-sm font-semibold text-white">
                    {authUser.profilePicture
                      ? <img src={authUser.profilePicture} alt="" className="size-full object-cover" />
                      : (authUser.displayName?.trim()?.[0] || authUser.email?.[0] || "?").toUpperCase()}
                  </span>
                  <ChevronDown className={`size-4 text-neutral-500 transition-transform ${accountMenuOpen ? "rotate-180" : ""}`} />
                </button>
                {accountMenuOpen && (
                  <div id="account-menu" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-neutral-200 bg-white p-2 shadow-lg">
                    <div className="border-b border-neutral-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-neutral-900">{authUser.displayName || "Account"}</p>
                      {authUser.email && <p className="truncate text-xs text-neutral-500">{authUser.email}</p>}
                    </div>
                    <Link
                      href="/account"
                      onClick={() => setAccountMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                    >
                      <UserRound className="size-4" />
                      Profile
                    </Link>
                    {isAdminUser && (
                      <Link
                        href="/admin"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                      >
                        <LayoutDashboard className="size-4" />
                        Admin dashboard
                      </Link>
                    )}
                    {isPartnerUser && !isAdminUser && (
                      <Link
                        href="/partner"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                      >
                        <LayoutDashboard className="size-4" />
                        Partner dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                    >
                      <LogOut className="size-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
            )
          )}
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="mx-auto flex w-full max-w-[1600px] flex-col gap-1 border-t border-neutral-200 pt-3 lg:hidden">
          {navLinks.map((link) => (
            <Link
              key={`${link.href}-${link.label}`}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-[#7A9B5F]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}

    </header>
  );
}
