import { useState } from "react"

import { RepeatEventAction } from "@/features/event/components/actions/RepeatEventAction"
import { RepeatEventOfferSheet } from "@/features/premium/components/offers/RepeatEventOfferSheet"

type RepeatEventSectionProps = {
  readonly eventId: string
  readonly hasPremium: boolean
}

/** "Zopakovat akci" for the main organizer, or the offer of premium behind the same button. */
export function RepeatEventSection({ eventId, hasPremium }: RepeatEventSectionProps) {
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  if (hasPremium) return <RepeatEventAction eventId={eventId} />
  return (
    <>
      <RepeatEventAction
        eventId={eventId}
        onOffer={() => setIsOfferOpen(true)}
      />
      <RepeatEventOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
