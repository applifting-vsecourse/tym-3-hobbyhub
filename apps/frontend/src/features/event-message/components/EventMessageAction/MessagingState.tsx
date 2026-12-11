import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type {
  EventMessageViolation,
  EventMessagingState,
} from "@/features/event-message/api/eventMessageSchemas"
import { firstReason } from "@/features/event-message/components/EventMessageAction/firstReason"

export function MessagingState({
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
