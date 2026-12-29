import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

/** Above this the badge stops counting. */
const BADGE_MAX = 99

/**
 * The number of unread messages on the way into the messages. Decorative:
 * the control it sits on says the number in its name.
 */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  const { t } = useTranslation()
  if (count <= 0) return null
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 typo-caption text-primary-foreground",
        className,
      )}
    >
      {count > BADGE_MAX ? t("chat.badgeOverflow", { max: BADGE_MAX }) : count}
    </span>
  )
}
