import { useEffect, useState } from "react"
import type mapboxgl from "mapbox-gl"
import { useTranslation } from "react-i18next"

import { ApproximateAreaMark, metresPerPixel } from "@/components/hobbyhub/map/ApproximateAreaMark"
import { MapMarker } from "@/components/hobbyhub/map/mapShared"

type ApproximateAreaProps = {
  map: mapboxgl.Map
  latitude: number
  longitude: number
  /** Radius in metres of the area that holds the place, as the API sends it. */
  radiusM: number
}

/** The approximate place on a map, sized in metres so it follows the zoom. */
export function ApproximateArea({ map, latitude, longitude, radiusM }: ApproximateAreaProps) {
  const { t } = useTranslation()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useEffect(() => {
    const follow = () => setZoom(map.getZoom())
    map.on("zoom", follow)
    return () => {
      map.off("zoom", follow)
    }
  }, [map])

  return (
    <MapMarker
      map={map}
      latitude={latitude}
      longitude={longitude}
      anchor="center"
      isBackdrop
    >
      <ApproximateAreaMark
        size={(2 * radiusM) / metresPerPixel(latitude, zoom)}
        label={t("events.map.approximateArea")}
      />
    </MapMarker>
  )
}
