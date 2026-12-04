import { useState } from "react"
import { EyeOff, Link2, UserCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/PremiumButton"
import { PremiumFacts } from "@/components/hobbyhub/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { NewEventVisibility } from "@/features/event/api/eventSchemas"

type EventVisibilityFieldProps = {
  readonly value: NewEventVisibility
  readonly onValueChange: (value: NewEventVisibility) => void
}

/**
 * #301: who sees a new event. Public until the organizer opens the premium
 * sheet and makes it private there; the same sheet takes it back.
 */
export function EventVisibilityField({ value, onValueChange }: EventVisibilityFieldProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  // While the sheet animates out, it keeps showing the value it opened with.
  const [shownValue, setShownValue] = useState(value)
  const isPrivate = shownValue === "PRIVATE"

  const choose = (next: NewEventVisibility) => {
    onValueChange(next)
    setIsOpen(false)
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="typo-label-lg text-foreground">{t("events.fields.visibility")}</p>
      <div
        role="status"
        className="flex flex-col gap-1"
      >
        <p className="typo-body text-foreground">{t(`events.visibility.${value}`)}</p>
        <p className="typo-small text-muted-foreground">{t(`events.visibilityHint.${value}`)}</p>
      </div>
      <PremiumButton
        type="button"
        onClick={() => {
          setShownValue(value)
          setIsOpen(true)
        }}
      >
        {t(value === "PRIVATE" ? "events.privateEvent.title" : "events.privateEvent.open")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t("events.privateEvent.title")}
        premium={{
          figure: t("events.privateEvent.figure"),
          text: t("events.privateEvent.text"),
        }}
        footer={
          <Button
            type="button"
            variant={isPrivate ? "outline" : "default"}
            className="w-full"
            onClick={() => choose(isPrivate ? "PUBLIC" : "PRIVATE")}
          >
            {t(isPrivate ? "events.privateEvent.makePublic" : "events.privateEvent.makePrivate")}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <PremiumFacts
            facts={[
              { icon: EyeOff, text: t("events.privateEvent.facts.hidden") },
              { icon: Link2, text: t("events.privateEvent.facts.link") },
              { icon: UserCheck, text: t("events.privateEvent.facts.approval") },
            ]}
          />
          <p className="typo-small text-muted-foreground">{t("events.privateEvent.final")}</p>
        </div>
      </ResponsiveSheet>
    </div>
  )
}
