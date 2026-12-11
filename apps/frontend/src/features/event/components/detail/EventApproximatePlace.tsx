import { lazy, Suspense } from "react"
import { useTranslation } from "react-i18next"

import type { EventPlacePin } from "@/features/event/components/detail/EventPlace"

// Mapbox is large; the detail of an event does not wait for it.
const EventLocationMap = lazy(() =>
  import("@/features/event/components/detail/EventLocationMap").then((module) => ({
    default: module.EventLocationMap,
  })),
)

type EventApproximatePlaceProps = {
  latitude: number
  longitude: number
  radiusM: number
  pin: EventPlacePin
}

/**
 * "Kde se sejdeme" for someone the hidden address (#218) is not for yet: only
 * the area that holds the place (ADR-0033). The exact place comes with a seat,
 * in `EventPlace`.
 */
export function EventApproximatePlace({
  latitude,
  longitude,
  radiusM,
  pin,
}: EventApproximatePlaceProps) {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-4">
      <h2 className="typo-h3 text-foreground">{t("events.detail.where.title")}</h2>
      <Suspense fallback={<div className="h-48 rounded-lg bg-muted md:h-60 xl:h-80" />}>
        <EventLocationMap
          latitude={latitude}
          longitude={longitude}
          approximateRadiusM={radiusM}
          activity={pin.activity}
          title={pin.title}
          state={pin.state}
        />
      </Suspense>
      <p className="typo-small text-muted-foreground">{t("events.detail.where.approximate")}</p>
    </section>
  )
}
