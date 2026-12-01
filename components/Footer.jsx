import Link from "next/link"

const siteLinks = [
  { label: "Home", href: "/" },
  { label: "Explore all cars", href: "/Explore" },
  { label: "Sign in", href: "/login" },
  { label: "My account", href: "/account" },
]

const brands = [
  "Toyota",
  "BMW",
  "Mercedes-Benz",
  "Hyundai",
  "Mazda",
  "Chevrolet",
  "Ford",
  "Honda",
  "Tesla",
  "Audi",
  "Volkswagen",
  "Land Rover",
  "Mitsubishi",
  "Rolls-Royce",
]

function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="w-full text-white" style={{ backgroundColor: "#7A9B5F" }}>
      <div className="mx-auto w-full max-w-[1600px] px-6 py-10 sm:px-8 md:px-12">
        <div className="grid gap-10 sm:grid-cols-[1fr_2fr]">
          <div>
            <Link href="/" aria-label="Magari Network home" className="inline-block text-2xl font-semibold text-white md:text-3xl">
              Magari Network
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/80">
              Find a dependable car for every journey with Magari Network.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-[1fr_2fr]">
            <nav aria-label="Footer navigation">
              <h2 className="mb-4 text-sm font-semibold">Explore</h2>
              <ul className="space-y-2.5">
                {siteLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-white/80 transition-colors hover:text-white hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Browse car brands">
              <h2 className="mb-4 text-sm font-semibold">Browse by brand</h2>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
                {brands.map((brand) => (
                  <li key={brand}>
                    <Link
                      href={`/Explore?brand=${encodeURIComponent(brand)}`}
                      className="text-sm text-white/80 transition-colors hover:text-white hover:underline"
                    >
                      {brand}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-9 border-t border-white/30 pt-5 text-xs text-white/75">
          &copy; {year} Magari Network. All rights reserved.
        </div>
      </div>
    </footer>
  )
}

export default Footer
