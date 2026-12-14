import { useTranslation } from "react-i18next"

import type { GroupEventPeriod } from "@/features/event/api/eventSchemas"

// Placeholders for the group-only events a non-member may not see. Bars, not the
// events themselves: nothing about them left the server, and the blur only says
// so to the eye (#269).
export function HiddenEvents({ count, period }: { count: number; period: GroupEventPeriod }) {
  const { t } = useTranslation()
  return (
    <div className="relative">
      <ul
        aria-hidden
        className="pointer-events-none select-none"
      >
        {Array.from({ length: Math.min(count, 3) }, (_, index) => (
          <li
            key={index}
            className="flex items-center gap-3 border-t border-border py-4 blur-sm"
          >
            <div className="h-10 w-16 shrink-0 rounded-md bg-muted" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-2/3 rounded-md bg-muted" />
              <div className="h-3 w-1/2 rounded-md bg-muted" />
            </div>
          </li>
        ))}
      </ul>
      <p className="absolute inset-0 flex items-center justify-center px-4 text-center typo-label-lg text-foreground">
        {t(
          period === "upcoming"
            ? "groups.detail.events.hiddenUpcoming"
            : "groups.detail.events.hidden",
          {
            count,
          },
        )}
      </p>
    </div>
  )
}
