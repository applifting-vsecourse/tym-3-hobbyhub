import { useEffect, useRef, useState, type RefObject } from "react"
import mapboxgl from "mapbox-gl"

import { DARK_STYLE, isDark, LIGHT_STYLE } from "@/components/hobbyhub/map/mapShared"
import { env } from "@/config/env"

import "mapbox-gl/dist/mapbox-gl.css"

type UseMapboxMapOptions = {
  center: [longitude: number, latitude: number]
  zoom: number
  /** `false` for a map that only shows a place and does not move. */
  isInteractive?: boolean
  /**
   * Adds the map's own controls and listeners right after it is made, so none
   * of its first events is missed. What it returns runs before the map is removed.
   */
  onCreate?: (map: mapboxgl.Map) => (() => void) | void
}

/**
 * The life of one Mapbox map in `containerRef`: the token, the theme and the
 * clean-up. `map` is set once it has loaded. `isBroken` means it cannot be drawn
 * (no WebGL, a refused token, no network); without a token neither happens, so
 * the caller checks the token itself. A new centre or zoom makes a new map.
 */
export function useMapboxMap(
  containerRef: RefObject<HTMLDivElement | null>,
  { center: [longitude, latitude], zoom, isInteractive = true, onCreate }: UseMapboxMapOptions,
) {
  const [map, setMap] = useState<mapboxgl.Map | null>(null)
  const [isBroken, setIsBroken] = useState(false)
  const onCreateRef = useRef(onCreate)
  useEffect(() => {
    onCreateRef.current = onCreate
  })

  useEffect(() => {
    const token = env.VITE_MAPBOX_TOKEN
    const container = containerRef.current
    if (!token || !container) return
    mapboxgl.accessToken = token
    let created: mapboxgl.Map
    try {
      created = new mapboxgl.Map({
        container,
        style: isDark() ? DARK_STYLE : LIGHT_STYLE,
        center: [longitude, latitude],
        zoom,
        interactive: isInteractive,
        attributionControl: false,
      })
    } catch {
      // Throws "Failed to initialize WebGL" where it is switched off or unsupported;
      // the rest of the page must carry on.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to the failed external system
      setIsBroken(true)
      return
    }
    let isLoaded = false
    // An error before the style is there means the map will stay grey (a bad token,
    // no network); later ones are single tiles failing, which the map shrugs off.
    created.on("error", () => {
      if (!isLoaded) setIsBroken(true)
    })
    created.addControl(new mapboxgl.AttributionControl({ compact: true }))
    created.on("load", () => {
      isLoaded = true
      setMap(created)
    })
    const cleanUp = onCreateRef.current?.(created)
    // Follow the theme switcher, which flips `.dark` on the root.
    const observer = new MutationObserver(() =>
      created.setStyle(isDark() ? DARK_STYLE : LIGHT_STYLE),
    )
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    return () => {
      observer.disconnect()
      cleanUp?.()
      created.remove()
      setMap(null)
    }
  }, [containerRef, longitude, latitude, zoom, isInteractive])

  return { map, isBroken }
}
