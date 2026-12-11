import { useEffect, useRef, useState } from "react"
import mapboxgl from "mapbox-gl"
import { useTranslation } from "react-i18next"

import { DARK_STYLE, isDark, LIGHT_STYLE } from "@/components/hobbyhub/map/mapShared"
import { env } from "@/config/env"
import { cn } from "@/lib/utils"

import "mapbox-gl/dist/mapbox-gl.css"

const ZOOM = 16

/** The pin, drawn in the primary colour of the theme: a token, not a hex, so it follows dark mode. */
function pinElement() {
  const element = document.createElement("div")
  element.className = "text-primary drop-shadow-float"
  element.innerHTML =
    '<svg width="32" height="40" viewBox="0 0 24 30" fill="currentColor" aria-hidden="true">' +
    '<path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.4 12 30 12 30s12-9.6 12-18.3C24 5.2 18.6 0 12 0Z"/>' +
    '<circle cx="12" cy="11.5" r="4.5" fill="var(--primary-foreground)"/></svg>'
  return element
}

type Position = { latitude: number; longitude: number }

type EventLocationPickerProps = {
  /**
   * Where the event is, or `null` while it has no position yet: the map is
   * then shown without a pin, and the first click puts one down.
   */
  position: Position | null
  /** Where the map is looking while there is no pin: the street or town of the address. */
  center: Position
  /** Called with the place the organiser dragged the pin to, or clicked on the map. */
  onChange: (position: Position) => void
  className?: string
}

/**
 * The small map of the form: a pin on the place of the address that the
 * organiser can drag, or move by a click, to say exactly where the event is.
 * Without a pin the event has no position, and the first click puts it down.
 * Without a Mapbox token, or where the map cannot be drawn, it shows nothing
 * and the address alone carries on.
 */
export function EventLocationPicker({
  position,
  center,
  onChange,
  className,
}: EventLocationPickerProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markerRef = useRef<mapboxgl.Marker | null>(null)
  const putPinRef = useRef<((at: Position) => void) | null>(null)
  const [isBroken, setIsBroken] = useState(false)
  const token = env.VITE_MAPBOX_TOKEN

  // The latest callback and position, read by the map's handlers, which are made once.
  const onChangeRef = useRef(onChange)
  const startRef = useRef({ position, center })
  useEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    const container = containerRef.current
    if (!token || !container) return
    mapboxgl.accessToken = token
    const { position: start, center: startCenter } = startRef.current
    const view = start ?? startCenter
    let map: mapboxgl.Map
    try {
      map = new mapboxgl.Map({
        container,
        style: isDark() ? DARK_STYLE : LIGHT_STYLE,
        center: [view.longitude, view.latitude],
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

    mapRef.current = map
    const putPin = (at: Position) => {
      const marker = markerRef.current
      if (marker) return marker.setLngLat([at.longitude, at.latitude])
      const created = new mapboxgl.Marker({
        element: pinElement(),
        anchor: "bottom",
        draggable: true,
      })
        .setLngLat([at.longitude, at.latitude])
        .addTo(map)
      created.on("dragend", () => {
        const { lat, lng } = created.getLngLat()
        onChangeRef.current({ latitude: lat, longitude: lng })
      })
      markerRef.current = created
    }
    if (start) putPin(start)
    map.on("click", (event) => {
      // A tap on the pin itself reaches the map too: it is not a new place.
      const target = event.originalEvent.target
      if (target instanceof Node && markerRef.current?.getElement().contains(target)) return
      putPin({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })
      onChangeRef.current({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })
    })
    putPinRef.current = putPin

    // Follow the theme switcher, which flips `.dark` on the root.
    const observer = new MutationObserver(() => map.setStyle(isDark() ? DARK_STYLE : LIGHT_STYLE))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    return () => {
      observer.disconnect()
      markerRef.current?.remove()
      map.remove()
      mapRef.current = null
      markerRef.current = null
      putPinRef.current = null
    }
  }, [token])

  // Another address or a position from outside: the pin and the view go there;
  // with no position there is no pin, and the view stays on the street or town.
  const latitude = position?.latitude
  const longitude = position?.longitude
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (latitude === undefined || longitude === undefined) {
      markerRef.current?.remove()
      markerRef.current = null
      map.easeTo({ center: [center.longitude, center.latitude] })
      return
    }
    const current = markerRef.current?.getLngLat()
    if (current?.lat === latitude && current.lng === longitude) return
    putPinRef.current?.({ latitude, longitude })
    map.easeTo({ center: [longitude, latitude] })
  }, [latitude, longitude, center.latitude, center.longitude])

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
