import type { ReactNode } from "react"

import { NavLink } from "@/components/NavLink"
import type { NavRoute } from "@/lib/navigation"
import { cn } from "@/lib/utils"

type HeaderNavLinkProps = {
  to: NavRoute
  isActive: boolean
  children: ReactNode
  /** `lg` on the white bar of the landing page's header. */
  size?: "md" | "lg"
}

export function HeaderNavLink({ to, isActive, children, size = "md" }: HeaderNavLinkProps) {
  return (
    <NavLink
      to={to}
      isActive={isActive}
      className={cn(
        "rounded-md whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        size === "lg" &&
          "flex min-h-11 items-center typo-label-lg text-foreground underline-offset-4 hover:underline",
        size === "md" && "px-2 py-1 typo-label",
        size === "md" &&
          (isActive
            ? "font-medium text-foreground"
            : "text-muted-foreground hover:text-foreground"),
      )}
    >
      {children}
    </NavLink>
  )
}
