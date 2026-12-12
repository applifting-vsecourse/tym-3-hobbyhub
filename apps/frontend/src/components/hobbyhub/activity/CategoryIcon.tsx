import type { SVGProps } from "react"

import { CATEGORIES, type ActivityCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { cn } from "@/lib/utils"

type CategoryIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  category: ActivityCategoryKey
  /** Pass when the icon carries meaning on its own; otherwise it is decorative. */
  label?: string
}

/** Icon of a main category of activities, drawn like `ActivityIcon`. */
export function CategoryIcon({ category, label, className, ...props }: CategoryIconProps) {
  const { Icon } = CATEGORIES[category]

  return (
    <Icon
      {...props}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("size-6 shrink-0", className)}
    />
  )
}
