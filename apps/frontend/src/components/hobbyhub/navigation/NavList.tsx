import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"

import type { SideNavItem } from "@/components/hobbyhub/navigation/SideNav"

type NavListProps = {
  /** What the links lead through, for screen readers. */
  label: string
  items: readonly (SideNavItem & { hint: string })[]
}

/** Pages of one place on a phone: rows with what is in each, set apart by hairlines. */
export function NavList({ label, items }: NavListProps) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-col divide-y divide-border">
        {items.map(({ id, to, icon: Icon, title, hint }) => (
          <li key={id}>
            <Link
              to={to}
              className="flex items-center gap-3 rounded-md py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
              >
                <Icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="typo-label-lg text-foreground">{title}</span>
                <span className="typo-small text-muted-foreground">{hint}</span>
              </span>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
