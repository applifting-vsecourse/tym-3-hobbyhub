import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

type RepeatEventActionProps = {
  readonly eventId: string
  /** Without premium the button opens its offer instead of the form. */
  readonly onOffer?: () => void
}

/**
 * On the detail of an event that is over, its main organizer's way to host it
 * again: the form of a new event, filled in after this one.
 */
export function RepeatEventAction({ eventId, onOffer }: RepeatEventActionProps) {
  const { t } = useTranslation()
  const label = t("events.repeat.action")

  return (
    <div className="flex flex-col items-start gap-2">
      {onOffer ? (
        <PremiumButton onClick={onOffer}>{label}</PremiumButton>
      ) : (
        <PremiumButton asChild>
          <Link
            to="/events/new"
            search={{ repeat: eventId }}
          >
            {label}
          </Link>
        </PremiumButton>
      )}
      <p className="typo-small text-muted-foreground">{t("events.repeat.text")}</p>
    </div>
  )
}
