import { Link, type LinkProps } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export type SideNavItem = {
  id: string
  to: LinkProps["to"]
  icon: LucideIcon
  title: string
}

type SideNavProps = {
  /** What the links lead through, for screen readers. */
  label: string
  items: readonly SideNavItem[]
  /** The open one; null when none of them is. */
  activeId: string | null
  className?: string
}

/**
 * Pages of one place beside the open one, from `md` up. On a phone the same
 * pages are a list of their own, `NavList`.
 */
export function SideNav({ label, items, activeId, className }: SideNavProps) {
  return (
    <nav
      aria-label={label}
      className={className}
    >
      <ul className="flex flex-col gap-1">
        {items.map(({ id, to, icon: Icon, title }) => (
          <li key={id}>
            <Link
              to={to}
              aria-current={id === activeId ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-md px-3 typo-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                id === activeId
                  ? "bg-accent text-accent-foreground"
                  : "text-foreground hover:bg-muted",
              )}
            >
              <Icon
                aria-hidden
                className={cn("size-5 shrink-0", id !== activeId && "text-muted-foreground")}
              />
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
