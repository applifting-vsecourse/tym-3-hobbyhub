import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { ApproximateArea } from "@/components/hobbyhub/map/ApproximateArea"
import { EventPin, type EventPinState } from "@/components/hobbyhub/map/EventPin"
import { MapMarker } from "@/components/hobbyhub/map/mapShared"
import { useMapboxMap } from "@/components/hobbyhub/map/useMapboxMap"
import { env } from "@/config/env"
import { cn } from "@/lib/utils"

const ZOOM = 15
// An area of about 1.5 km across fits even the low map of a phone.
const APPROXIMATE_ZOOM = 12

type EventLocationMapProps = {
  latitude: number
  longitude: number
  /** Key of the activity icon on the pin. */
  activity: string
  title: string
  state: EventPinState
  /**
   * Set when the position is only the middle of an area (a hidden address,
   * ADR-0033): the map shows the area, never a pin that would look exact.
   */
  approximateRadiusM?: number | null
  className?: string
}

/**
 * One event on a small map that does not move: the same pin as on the big map,
 * so the place is recognised at a glance, or the area of a hidden address. Without a Mapbox token, or where the
 * map cannot be drawn, it shows nothing and the address beside it carries on.
 */
export function EventLocationMap({
  latitude,
  longitude,
  activity,
  title,
  state,
  approximateRadiusM,
  className,
}: EventLocationMapProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const token = env.VITE_MAPBOX_TOKEN
  // No WebGL or a refused token: the address and the navigation link are enough.
  const { map, isBroken } = useMapboxMap(containerRef, {
    center: [longitude, latitude],
    zoom: approximateRadiusM ? APPROXIMATE_ZOOM : ZOOM,
    isInteractive: false,
  })

  if (!token || isBroken) return null

  return (
    <div
      className={cn("relative h-48 overflow-hidden rounded-lg bg-muted md:h-60 xl:h-80", className)}
    >
      {/* Mapbox's stylesheet makes its container `position: relative`, so the
          filling is done by this wrapper, not by the container. */}
      <div className="absolute inset-0">
        <div
          ref={containerRef}
          className="size-full"
          role="region"
          aria-label={t("events.detail.where.mapLabel")}
        />
      </div>
      {map && approximateRadiusM ? (
        <ApproximateArea
          map={map}
          latitude={latitude}
          longitude={longitude}
          radiusM={approximateRadiusM}
        />
      ) : map ? (
        <MapMarker
          map={map}
          latitude={latitude}
          longitude={longitude}
          anchor="center"
        >
          <EventPin
            activity={activity}
            title={title}
            state={state}
            isCompact
          />
        </MapMarker>
      ) : null}
    </div>
  )
}
