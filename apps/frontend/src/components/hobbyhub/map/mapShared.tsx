import { useEffect, useState, type ReactNode } from "react"
import mapboxgl from "mapbox-gl"
import { createPortal } from "react-dom"

// What the maps have in common, kept apart from all of them so the small one does
// not pull in the big one.

export const LIGHT_STYLE = "mapbox://styles/mapbox/light-v11"
export const DARK_STYLE = "mapbox://styles/mapbox/dark-v11"

// Prague, until there is something to fit.
export const FALLBACK_CENTER: [number, number] = [14.4378, 50.0755]
export const FALLBACK_ZOOM = 10

export const isDark = () => document.documentElement.classList.contains("dark")

type MapMarkerProps = {
  map: mapboxgl.Map
  latitude: number
  longitude: number
  anchor: "bottom" | "center"
  /** Pixels to shift the marker sideways from its position, to lay pins on one spot side by side. */
  offsetX?: number
  /** Drawn over the other markers, whatever order they were added in (#298: a topped event). */
  isRaised?: boolean
  /**
   * Drawn under every other marker and lets clicks and drags through to the map
   * (and the pins) beneath it: an area, not something to press.
   */
  isBackdrop?: boolean
  children: ReactNode
}

/**
 * Markers are siblings in the order they were added; only a z-index decides
 * which is on top: a backdrop under the pins, a raised pin over them.
 */
const stack = (element: HTMLElement, isBackdrop: boolean, isRaised: boolean) => {
  element.style.zIndex = isBackdrop ? "0" : isRaised ? "2" : "1"
}

/** Puts React content on the map: a Mapbox marker whose element React draws into. */
export function MapMarker({
  map,
  latitude,
  longitude,
  anchor,
  offsetX = 0,
  isRaised = false,
  isBackdrop = false,
  children,
}: MapMarkerProps) {
  const [element] = useState(() => {
    const created = document.createElement("div")
    // A backdrop added later than the pins must still stay under them.
    stack(created, isBackdrop, false)
    if (isBackdrop) created.style.pointerEvents = "none"
    return created
  })
  useEffect(() => {
    stack(element, isBackdrop, isRaised)
  }, [element, isBackdrop, isRaised])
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
