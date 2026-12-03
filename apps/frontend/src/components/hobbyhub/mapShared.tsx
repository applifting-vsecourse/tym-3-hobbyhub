import { useEffect, useState, type ReactNode } from "react"
import mapboxgl from "mapbox-gl"
import { createPortal } from "react-dom"

// What the big map of events and the small map of one place have in common, kept
// apart from both so the small one does not pull in the big one.

export const LIGHT_STYLE = "mapbox://styles/mapbox/light-v11"
export const DARK_STYLE = "mapbox://styles/mapbox/dark-v11"

export const isDark = () => document.documentElement.classList.contains("dark")

type MapMarkerProps = {
  map: mapboxgl.Map
  latitude: number
  longitude: number
  anchor: "bottom" | "center"
  /** Pixels to shift the marker sideways from its position, to lay pins on one spot side by side. */
  offsetX?: number
  /**
   * Drawn under every other marker and lets clicks and drags through to the map
   * (and the pins) beneath it: an area, not something to press.
   */
  isBackdrop?: boolean
  children: ReactNode
}

/** Puts React content on the map: a Mapbox marker whose element React draws into. */
export function MapMarker({
  map,
  latitude,
  longitude,
  anchor,
  offsetX = 0,
  isBackdrop = false,
  children,
}: MapMarkerProps) {
  const [element] = useState(() => {
    const created = document.createElement("div")
    // Markers are siblings in the order they were added; a backdrop added later
    // than the pins must still stay under them.
    created.style.zIndex = isBackdrop ? "0" : "1"
    if (isBackdrop) created.style.pointerEvents = "none"
    return created
  })
  useEffect(() => {
    const marker = new mapboxgl.Marker({ element, anchor, offset: [offsetX, 0] })
      .setLngLat([longitude, latitude])
      .addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, element, anchor, offsetX, latitude, longitude])
  return createPortal(children, element)
}
