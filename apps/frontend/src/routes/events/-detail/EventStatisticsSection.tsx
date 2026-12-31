import { useState } from "react"

import { EventStatistics } from "@/features/event-statistics/components/EventStatistics"
import { LockedStatistics } from "@/features/event-statistics/components/LockedStatistics"
import { StatisticsOfferSheet } from "@/features/premium/components/offers/StatisticsOfferSheet"
import { PremiumIntro } from "@/features/premium/components/reminders/PremiumIntro"

type EventStatisticsSectionProps = {
  readonly eventId: string
  readonly userId: string
  readonly hasPremium: boolean
}

/**
 * The statistics of the event for its main organizer, or the offer of premium
 * in their place. Rendered once it is known which of the two it is.
 */
export function EventStatisticsSection({
  eventId,
  userId,
  hasPremium,
}: EventStatisticsSectionProps) {
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  if (hasPremium) {
    return (
      <EventStatistics
        eventId={eventId}
        userId={userId}
        intro={<PremiumIntro intro="STATISTICS" />}
      />
    )
  }
  return (
    <>
      <LockedStatistics onUnlock={() => setIsOfferOpen(true)} />
      <StatisticsOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
