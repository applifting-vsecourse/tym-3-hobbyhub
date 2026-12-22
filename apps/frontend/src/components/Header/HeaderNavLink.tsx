import type { ReactNode } from "react"

import { NavLink } from "@/components/NavLink"
import type { NavRoute } from "@/lib/navigation"
import { cn } from "@/lib/utils"

type HeaderNavLinkProps = {
  to: NavRoute
  isActive: boolean
  children: ReactNode
  /** `lg` on the photo of the landing page. */
  size?: "md" | "lg"
}

export function HeaderNavLink({ to, isActive, children, size = "md" }: HeaderNavLinkProps) {
  return (
    <NavLink
      to={to}
      isActive={isActive}
      className={cn(
        "rounded-md py-1 whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        size === "lg" ? "typo-label-lg underline-offset-4 hover:underline" : "px-2 typo-label",
        isActive ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </NavLink>
  )
}
