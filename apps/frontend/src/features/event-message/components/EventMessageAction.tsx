import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import {
  EventMessageRefusedError,
  eventMessagingQueryOptions,
} from "@/features/event-message/api/eventMessageRequests"
import type { EventMessageViolation } from "@/features/event-message/api/eventMessageSchemas"
import { MessagingState } from "@/features/event-message/components/EventMessageAction/MessagingState"
import {
  EventMessageForm,
  type EventMessageValues,
} from "@/features/event-message/components/EventMessageForm"
import { useSendEventMessage } from "@/features/event-message/hooks/useSendEventMessage"
import { firstReason } from "@/features/event-message/lib/firstReason"

/**
 * ADR-0040: "Zpráva účastníkům" beside the participants: the organizer,
 * or a co-organizer, writes to the approved participants, all of them or a
 * few. When no message can go, the section says why instead of offering it.
 */
export function EventMessageAction({
  eventId,
  isEmbedded = false,
}: {
  eventId: string
  /** Inside another section, which has its own heading (the noticeboard). */
  isEmbedded?: boolean
}) {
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
  const submit = async (values: EventMessageValues) => {
    const sent = await send.mutateAsync({ eventId, ...values })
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

  const Wrapper = isEmbedded ? "div" : "section"

  return (
    <Wrapper
      aria-labelledby={isEmbedded ? undefined : headingId}
      className={cn("flex flex-col gap-3", !isEmbedded && "border-t border-border pt-6")}
    >
      {isEmbedded ? null : (
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("eventMessage.title")}
        </h2>
      )}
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
    </Wrapper>
  )
}
