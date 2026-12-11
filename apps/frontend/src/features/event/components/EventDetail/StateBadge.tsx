import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { EventState } from "@/features/event/components/EventDetail/eventDetailFacts"

export function StateBadge({ state }: { readonly state: Exclude<EventState, "open"> }) {
  const { t } = useTranslation()
  const status = {
    cancelled: "rejected",
    finished: "neutral",
    notHeld: "neutral",
    started: "neutral",
    full: "approved",
  } as const

  return <StatusBadge status={status[state]}>{t(`events.detail.state.${state}`)}</StatusBadge>
}
