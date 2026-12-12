import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

export function ContactLink({
  href,
  icon,
  label,
  isExternal = false,
}: {
  href: string
  icon: ReactNode
  label: string
  isExternal?: boolean
}) {
  return (
    <Button
      asChild
      variant="outline"
      className="justify-start"
    >
      <a
        href={href}
        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {icon}
        <span className="truncate">{label}</span>
      </a>
    </Button>
  )
}
