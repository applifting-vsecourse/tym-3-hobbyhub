import { useEffect, useRef, useState } from "react"
import mapboxgl from "mapbox-gl"
import { useTranslation } from "react-i18next"

import { DARK_STYLE, isDark, LIGHT_STYLE } from "@/components/hobbyhub/mapShared"
import { env } from "@/config/env"
import { cn } from "@/lib/utils"

import "mapbox-gl/dist/mapbox-gl.css"

const ZOOM = 16

type EventLocationPickerProps = {
  latitude: number
  longitude: number
  /** Called with the place the organiser dragged the pin to, or clicked on the map. */
  onChange: (position: { latitude: number; longitude: number }) => void
  className?: string
}

/**
 * The small map of the form: a pin on the place of the address that the
 * organiser can drag, or move by a click, to say exactly where the event is.
 * Without a Mapbox token, or where the map cannot be drawn, it shows nothing
 * and the address alone carries on.
 */
export function EventLocationPicker({
  latitude,
  longitude,
  onChange,
  className,
}: EventLocationPickerProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markerRef = useRef<mapboxgl.Marker | null>(null)
  const [isBroken, setIsBroken] = useState(false)
  const token = env.VITE_MAPBOX_TOKEN

  // The latest callback and position, read by the map's handlers, which are made once.
  const onChangeRef = useRef(onChange)
  const startRef = useRef({ latitude, longitude })
  useEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    const container = containerRef.current
    if (!token || !container) return
    mapboxgl.accessToken = token
    const { latitude: lat, longitude: lng } = startRef.current
    let map: mapboxgl.Map
    try {
      map = new mapboxgl.Map({
        container,
        style: isDark() ? DARK_STYLE : LIGHT_STYLE,
        center: [lng, lat],
        zoom: ZOOM,
        attributionControl: false,
      })
    } catch {
      // No WebGL: the address alone is enough.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to the failed external system
      setIsBroken(true)
      return
    }
    let isLoaded = false
    map.on("error", () => {
      if (!isLoaded) setIsBroken(true)
    })
    map.on("load", () => {
      isLoaded = true
    })
    map.addControl(new mapboxgl.AttributionControl({ compact: true }))
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }))

    const marker = new mapboxgl.Marker({ draggable: true, color: "#e11d48" })
      .setLngLat([lng, lat])
      .addTo(map)
    marker.on("dragend", () => {
      const { lat: nextLat, lng: nextLng } = marker.getLngLat()
      onChangeRef.current({ latitude: nextLat, longitude: nextLng })
    })
    map.on("click", (event) => {
      marker.setLngLat(event.lngLat)
      onChangeRef.current({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })
    })

    // Follow the theme switcher, which flips `.dark` on the root.
    const observer = new MutationObserver(() => map.setStyle(isDark() ? DARK_STYLE : LIGHT_STYLE))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    mapRef.current = map
    markerRef.current = marker
    return () => {
      observer.disconnect()
      marker.remove()
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [token])

  // Another address was picked: the pin and the view go there.
  useEffect(() => {
    const marker = markerRef.current
    const map = mapRef.current
    if (!marker || !map) return
    const current = marker.getLngLat()
    if (current.lat === latitude && current.lng === longitude) return
    marker.setLngLat([longitude, latitude])
    map.easeTo({ center: [longitude, latitude] })
  }, [latitude, longitude])

  if (!token || isBroken) return null

  return (
    <div className={cn("relative h-48 overflow-hidden rounded-lg bg-muted md:h-60", className)}>
      {/* Mapbox's stylesheet makes its container `position: relative`, so the
          filling is done by this wrapper, not by the container. */}
      <div className="absolute inset-0">
        <div
          ref={containerRef}
          className="size-full"
          role="region"
          aria-label={t("events.form.pinMapLabel")}
        />
      </div>
    </div>
  )
}
