import { cn } from "@/lib/utils"

/** The dot that marks an unread notification; the same place when read. */
export function UnreadDot({ isUnread }: { isUnread: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-2 size-2 shrink-0 rounded-full",
        isUnread ? "bg-primary" : "bg-transparent",
      )}
    />
  )
}
