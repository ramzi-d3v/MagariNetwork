import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"

export default function AdminStatCard({ label, value, detail, icon: Icon, href }) {
  const card = (
    <Card className="gap-0 border-border/70 bg-white py-0 shadow-none transition-all hover:border-[#b8c9a9] hover:shadow-xs">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {label}
            </p>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {value}
            </p>
            {detail && (
              <p className="mt-1 truncate text-xs text-muted-foreground">{detail}</p>
            )}
          </div>
          {Icon && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#dfe8d7] bg-[#eef3e9] text-[#55713e]">
              <Icon className="size-4" />
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )

  if (href) {
    return (
      <Link href={href} className="block focus:outline-none">
        {card}
      </Link>
    )
  }

  return card
}
