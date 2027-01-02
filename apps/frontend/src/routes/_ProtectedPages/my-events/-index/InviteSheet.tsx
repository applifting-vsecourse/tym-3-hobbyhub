import { useState, type RefObject } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { myEventsKeys } from "@/lib/my-events-keys"

import { activityName } from "@/features/activity/activityName"
import { PromotionSheet } from "@/features/event-promotion/components/PromotionSheet"
import { ToppingSheet } from "@/features/event-topping/components/ToppingSheet"
import { eventKeys } from "@/features/event/api/eventKeys"
import type { EventListItem } from "@/features/event/api/eventSchemas"
import { EventShareSheet } from "@/features/event/components/actions/EventShareSheet"
import { timeUntil } from "@/features/event/lib/myEvents"
import { BoostOfferSheet } from "@/features/premium/components/offers/BoostOfferSheet"

import { InviteBoost } from "./InviteSheet/InviteBoost"

/**
 * An event to find people for. `canBoost`: its main organizer asks, and it is
 * public; `isGroupOnly`: its link opens it to the members of its group only.
 */
export type InviteTarget = { event: EventListItem; canBoost: boolean; isGroupOnly: boolean }

type Step = "invite" | "offer" | "promotion" | "topping"

type InviteSheetProps = {
  target: InviteTarget
  userId: string
  now: Date
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The button that opened it; it stands on the page, not in this window. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * "Pozvat lidi": the message for friends first, for it costs nothing, and under
 * it the two ways to people around, which belong to premium. Without it they
 * lead to its offer; with it every pick goes on to its own confirmation and has
 * the way back here. Who may not get the event noticed has just the message.
 */
export function InviteSheet({
  target,
  userId,
  now,
  isOpen,
  onOpenChange,
  returnFocusRef,
}: InviteSheetProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [step, setStep] = useState<Step>("invite")
  const { event, canBoost, isGroupOnly } = target
  const missing = missingCount({ taken: event.takenCount, min: event.minParticipants })

  const sheetOf = (own: Step) => ({
    isOpen: isOpen && step === own,
    returnFocusRef,
    onOpenChange: (isNextOpen: boolean) => {
      // The step before closes because the next one opened, not the window.
      if (isNextOpen || step !== own) return
      onOpenChange(false)
      setStep("invite")
    },
  })
  const back = () => setStep("invite")

  return (
    <>
      <EventShareSheet
        {...sheetOf("invite")}
        event={event}
        isGroupOnly={isGroupOnly}
        title={t("myEvents.invite.title")}
        description={
          missing > 0
            ? t("myEvents.invite.description", {
                when: timeUntil(event.startAt, now, i18n.language),
                count: missing,
              })
            : undefined
        }
        more={
          canBoost ? (
            <InviteBoost
              event={event}
              userId={userId}
              activityLabel={activityName(t, event.activity)}
              onChoose={setStep}
            />
          ) : undefined
        }
      />
      {canBoost ? (
        <>
          <BoostOfferSheet
            {...sheetOf("offer")}
            eventId={event.id}
          />
          <PromotionSheet
            {...sheetOf("promotion")}
            event={event}
            userId={userId}
            onBack={back}
            onPromoted={() => {
              void queryClient.invalidateQueries({ queryKey: eventKeys.all() })
              void queryClient.invalidateQueries({ queryKey: myEventsKeys.all() })
            }}
          />
          <ToppingSheet
            {...sheetOf("topping")}
            event={event}
            userId={userId}
            onBack={back}
          />
        </>
      ) : null}
    </>
  )
}
