import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

// Half of PersonAvatar's size of the same name: the avatar reaches halfway
// over the cover above it. Kept here, not on screens, because it follows the
// avatar's geometry rather than the spacing scale (DESIGN.md › Spacing).
const LIFT = {
  xl: "-mt-7",
  "2xl": "-mt-12 md:-mt-14",
} as const

type OverCoverProps = ComponentProps<"div"> & {
  /** The size of the PersonAvatar inside, as PersonAvatar names it. */
  avatarSize: keyof typeof LIFT
}

/** The row right under a ProfileCover whose avatar reaches halfway over it. */
export function OverCover({ avatarSize, className, ...props }: OverCoverProps) {
  return (
    <div
      className={cn(LIFT[avatarSize], className)}
      {...props}
    />
  )
}
