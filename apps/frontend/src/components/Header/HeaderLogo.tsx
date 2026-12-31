import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Logo } from "@/components/hobbyhub/Logo"
import { cn } from "@/lib/utils"

// One wordmark at every width, as in the Figma header (mobile and desktop).
export function HeaderLogo({ className }: { className?: string }) {
  return (
    <Link
      to={ROUTES.home}
      className={cn(
        "flex shrink-0 items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        className,
      )}
    >
      <Logo
        variant="wordmark"
        className="h-7"
      />
    </Link>
  )
}
