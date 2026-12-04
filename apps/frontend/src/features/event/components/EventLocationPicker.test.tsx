import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { EventLocationPicker } from "@/features/event/components/EventLocationPicker"

// WebGL does not exist in jsdom: a stand-in map and marker that record what the
// picker asks of them and let the test play a drag and a click.
const mapbox = vi.hoisted(() => {
  const state = {
    dragend: undefined as (() => void) | undefined,
    click: undefined as ((event: { lngLat: { lat: number; lng: number } }) => void) | undefined,
    markerAt: { lat: 50, lng: 14 },
    easeTo: vi.fn(),
  }
  return state
})

vi.mock("mapbox-gl", () => {
  class FakeMap {
    on(name: string, handler: never) {
      if (name === "click") mapbox.click = handler
    }
    addControl = vi.fn()
    easeTo = mapbox.easeTo
    setStyle = vi.fn()
    remove = vi.fn()
  }
  class FakeMarker {
    setLngLat(position: [number, number] | { lat: number; lng: number }) {
      mapbox.markerAt = Array.isArray(position)
        ? { lng: position[0], lat: position[1] }
        : { lat: position.lat, lng: position.lng }
      return this
    }
    addTo() {
      return this
    }
    on(name: string, handler: () => void) {
      if (name === "dragend") mapbox.dragend = handler
    }
    getLngLat() {
      return mapbox.markerAt
    }
    remove = vi.fn()
  }
  return {
    default: {
      accessToken: "",
      Map: FakeMap,
      Marker: FakeMarker,
      AttributionControl: class {},
      NavigationControl: class {},
    },
  }
})

vi.mock("@/config/env", () => ({
  env: {
    VITE_API_URL: "http://api.test/api",
    VITE_BETTER_AUTH_URL: "http://api.test",
    VITE_MAPBOX_TOKEN: "test-token",
  },
}))

describe("EventLocationPicker", () => {
  it("draws the map with the pin on the address", () => {
    mapbox.markerAt = { lat: 50.08, lng: 14.42 }
    render(
      <EventLocationPicker
        latitude={50.08}
        longitude={14.42}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole("region", { name: /špendlíkem/i })).toBeInTheDocument()
  })

  it("reports the place the pin is dragged to", () => {
    const onChange = vi.fn()
    render(
      <EventLocationPicker
        latitude={50.08}
        longitude={14.42}
        onChange={onChange}
      />,
    )

    mapbox.markerAt = { lat: 50.09, lng: 14.43 }
    mapbox.dragend?.()

    expect(onChange).toHaveBeenCalledWith({ latitude: 50.09, longitude: 14.43 })
  })

  it("moves the pin to a click on the map", () => {
    const onChange = vi.fn()
    render(
      <EventLocationPicker
        latitude={50.08}
        longitude={14.42}
        onChange={onChange}
      />,
    )

    mapbox.click?.({ lngLat: { lat: 50.1, lng: 14.5 } })

    expect(onChange).toHaveBeenCalledWith({ latitude: 50.1, longitude: 14.5 })
  })

  it("follows another address by moving the pin and the view", () => {
    const { rerender } = render(
      <EventLocationPicker
        latitude={50.08}
        longitude={14.42}
        onChange={vi.fn()}
      />,
    )

    rerender(
      <EventLocationPicker
        latitude={49.2}
        longitude={16.6}
        onChange={vi.fn()}
      />,
    )

    expect(mapbox.markerAt).toEqual({ lng: 16.6, lat: 49.2 })
    expect(mapbox.easeTo).toHaveBeenCalledWith({ center: [16.6, 49.2] })
  })
})
