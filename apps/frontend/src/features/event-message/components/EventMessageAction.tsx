import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import {
  EventMessageRefusedError,
  eventMessagingQueryOptions,
} from "@/features/event-message/api/eventMessageRequests"
import type {
  EventMessageViolation,
  EventMessagingState,
} from "@/features/event-message/api/eventMessageSchemas"
import {
  EventMessageForm,
  type EventMessageValues,
} from "@/features/event-message/components/EventMessageForm"
import { useSendEventMessage } from "@/features/event-message/hooks/useSendEventMessage"

// The one reason to show when there are several: what the organizer can do
// least about first.
const REASON_ORDER: EventMessageViolation[] = [
  "EVENT_CANCELLED",
  "EVENT_NOT_PUBLISHED",
  "EVENT_HIDDEN",
  "EVENT_FINISHED",
  "NO_RECIPIENTS",
  "LIMIT_REACHED",
  "RECIPIENT_NOT_PARTICIPANT",
]

const firstReason = (violations: EventMessageViolation[]) =>
  REASON_ORDER.find((violation) => violations.includes(violation)) ?? null

/**
 * #329, ADR-0040: "Zpráva účastníkům" beside the participants: the organizer,
 * or a co-organizer, writes to the approved participants, all of them or a
 * few. When no message can go, the section says why instead of offering it.
 */
export function EventMessageAction({ eventId }: { eventId: string }) {
  const { t, i18n } = useTranslation()
  const formId = useId()
  const headingId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const stateQuery = useQuery(eventMessagingQueryOptions(eventId))
  const send = useSendEventMessage(eventId)
  const state = stateQuery.data

  const formatMoment = (date: Date) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: "long", timeStyle: "short" }).format(date)

  const reasonText = (violation: EventMessageViolation, nextAllowedAt: Date | null) =>
    t(`eventMessage.violations.${violation}`, {
      limit: state?.limit ?? 0,
      date: nextAllowedAt ? formatMoment(nextAllowedAt) : "",
    })

  // Throws on a failure, so the form keeps its text and stays guarded.
  const submit = async ({ message, recipientIds }: EventMessageValues) => {
    const sent = await send.mutateAsync({ eventId, message, recipientIds })
    setIsOpen(false)
    toast.success(t("eventMessage.sent", { count: sent.recipientCount }))
  }

  const refusal = send.error instanceof EventMessageRefusedError ? send.error : null
  const refusalReason = refusal ? firstReason(refusal.violations) : null
  const errorMessage = send.error
    ? refusalReason
      ? reasonText(refusalReason, refusal?.nextAllowedAt ?? state?.nextAllowedAt ?? null)
      : t("eventMessage.failed")
    : null

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border pt-6"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventMessage.title")}
      </h2>
      {state ? (
        <MessagingState
          state={state}
          reasonText={reasonText}
          onOpen={() => {
            send.reset()
            setIsOpen(true)
          }}
        />
      ) : stateQuery.isError ? (
        <div className="flex flex-col items-start gap-2">
          <p className="typo-small text-destructive">{t("eventMessage.loadError")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => void stateQuery.refetch()}
          >
            {t("eventMessage.retry")}
          </Button>
        </div>
      ) : (
        <Loader
          variant="seats"
          label={t("eventMessage.loading")}
        />
      )}

      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t("eventMessage.title")}
        hasCloseButton
        // The form has the message field; the button must not cover it.
        isFooterScrolling
        footer={
          <Button
            type="submit"
            form={formId}
            className="w-full"
            disabled={send.isPending}
          >
            {send.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("eventMessage.submit")}
          </Button>
        }
      >
        {state ? (
          <EventMessageForm
            formId={formId}
            recipients={state.recipients}
            remainingText={t("eventMessage.remaining", {
              count: state.remaining,
              limit: state.limit,
            })}
            isPending={send.isPending}
            errorMessage={errorMessage}
            onSubmit={submit}
          />
        ) : null}
      </ResponsiveSheet>
    </section>
  )
}

function MessagingState({
  state,
  reasonText,
  onOpen,
}: {
  state: EventMessagingState
  reasonText: (violation: EventMessageViolation, nextAllowedAt: Date | null) => string
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const reason = firstReason(state.violations)

  if (reason) {
    return (
      <p className="typo-small text-muted-foreground">{reasonText(reason, state.nextAllowedAt)}</p>
    )
  }
  return (
    <>
      <p className="typo-small text-muted-foreground">{t("eventMessage.intro")}</p>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={onOpen}
      >
        {t("eventMessage.open")}
      </Button>
    </>
  )
}
