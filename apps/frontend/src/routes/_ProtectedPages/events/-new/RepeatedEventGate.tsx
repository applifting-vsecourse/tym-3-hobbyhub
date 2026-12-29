import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"

import type { Event } from "@/features/event/api/eventSchemas"
import { useRepeatedEvent } from "@/features/event/hooks/useRepeatedEvent"
import { usePremiumState } from "@/features/premium/hooks/usePremium"

import { RepeatLoadError } from "./RepeatLoadError"

type RepeatedEventGateProps = {
  /** The past event to repeat; undefined for a plain new event. */
  readonly eventId: string | undefined
  readonly children: (repeated: Event | undefined) => ReactNode
}

/**
 * Opens the form of a new event only once the event it repeats is there: the
 * form takes its values over once, as it opens.
 */
export function RepeatedEventGate({ eventId, children }: RepeatedEventGateProps) {
  const { t } = useTranslation()
  const repeated = useRepeatedEvent(eventId, usePremiumState())

  if (repeated.isError) return <RepeatLoadError onRetry={repeated.retry} />
  if (repeated.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Loader
          variant="player"
          label={t("events.detail.loading")}
        />
      </div>
    )
  }
  return children(repeated.event)
}
