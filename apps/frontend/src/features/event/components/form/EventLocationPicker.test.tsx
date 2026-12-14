import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { EventLocationPicker } from "@/features/event/components/form/EventLocationPicker"

// WebGL does not exist in jsdom: a stand-in map and marker that record what the
// picker asks of them and let the test play a drag and a click.
const mapbox = vi.hoisted(() => {
  const state = {
    dragend: undefined as (() => void) | undefined,
    click: undefined as
      | ((event: {
          lngLat: { lat: number; lng: number }
          originalEvent: { target: EventTarget | null }
        }) => void)
      | undefined,
    markerElement: document.createElement("div"),
    markerAt: { lat: 50, lng: 14 },
    markers: 0,
    removed: 0,
    center: undefined as [number, number] | undefined,
    easeTo: vi.fn(),
  }
  return state
})

vi.mock("mapbox-gl", () => {
  class FakeMap {
    constructor(options: { center: [number, number] }) {
      mapbox.center = options.center
    }
    on(name: string, handler: never) {
      if (name === "click") mapbox.click = handler
    }
    addControl = vi.fn()
    easeTo = mapbox.easeTo
    setStyle = vi.fn()
    remove = vi.fn()
  }
  class FakeMarker {
    constructor() {
      mapbox.markers += 1
    }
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
    getElement() {
      return mapbox.markerElement
    }
    remove = () => {
      mapbox.removed += 1
    }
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

const PRAGUE = { latitude: 50.08, longitude: 14.42 }

describe("EventLocationPicker", () => {
  beforeEach(() => {
    mapbox.markers = 0
    mapbox.removed = 0
    mapbox.center = undefined
    mapbox.click = undefined
    mapbox.dragend = undefined
    mapbox.markerAt = { lat: 50, lng: 14 }
    mapbox.easeTo.mockClear()
  })

  it("draws the map with the pin on the position", () => {
    mapbox.markerAt = { lat: 50.08, lng: 14.42 }
    render(
      <EventLocationPicker
        position={PRAGUE}
        center={PRAGUE}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole("region", { name: /špendlíkem/i })).toBeInTheDocument()
    expect(mapbox.markers).toBe(1)
  })

  it("looks at the centre and has no pin while there is no position", () => {
    render(
      <EventLocationPicker
        position={null}
        center={{ latitude: 49.2, longitude: 16.6 }}
        onChange={vi.fn()}
      />,
    )

    expect(mapbox.center).toEqual([16.6, 49.2])
    expect(mapbox.markers).toBe(0)
  })

  it("puts the pin down with a click on the map and reports the place", () => {
    const onChange = vi.fn()
    render(
      <EventLocationPicker
        position={null}
        center={PRAGUE}
        onChange={onChange}
      />,
    )

    mapbox.click?.({ lngLat: { lat: 50.1, lng: 14.5 }, originalEvent: { target: document.body } })

    expect(mapbox.markers).toBe(1)
    expect(onChange).toHaveBeenCalledWith({ latitude: 50.1, longitude: 14.5 })
  })

  it("reports the place the pin is dragged to", () => {
    const onChange = vi.fn()
    render(
      <EventLocationPicker
        position={PRAGUE}
        center={PRAGUE}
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
        position={PRAGUE}
        center={PRAGUE}
        onChange={onChange}
      />,
    )

    mapbox.click?.({ lngLat: { lat: 50.1, lng: 14.5 }, originalEvent: { target: document.body } })

    expect(onChange).toHaveBeenCalledWith({ latitude: 50.1, longitude: 14.5 })
  })

  it("ignores a tap on the pin itself, which is no new place", () => {
    const onChange = vi.fn()
    render(
      <EventLocationPicker
        position={PRAGUE}
        center={PRAGUE}
        onChange={onChange}
      />,
    )

    mapbox.click?.({
      lngLat: { lat: 50.1, lng: 14.5 },
      originalEvent: { target: mapbox.markerElement },
    })

    expect(onChange).not.toHaveBeenCalled()
  })

  it("follows another position by moving the pin and the view", () => {
    const { rerender } = render(
      <EventLocationPicker
        position={PRAGUE}
        center={PRAGUE}
        onChange={vi.fn()}
      />,
    )

    const next = { latitude: 49.2, longitude: 16.6 }
    rerender(
      <EventLocationPicker
        position={next}
        center={next}
        onChange={vi.fn()}
      />,
    )

    expect(mapbox.markerAt).toEqual({ lng: 16.6, lat: 49.2 })
    expect(mapbox.easeTo).toHaveBeenCalledWith({ center: [16.6, 49.2] })
  })

  it("takes the pin away when the position is lost, and looks at the centre", () => {
    const { rerender } = render(
      <EventLocationPicker
        position={PRAGUE}
        center={PRAGUE}
        onChange={vi.fn()}
      />,
    )

    rerender(
      <EventLocationPicker
        position={null}
        center={{ latitude: 49.2, longitude: 16.6 }}
        onChange={vi.fn()}
      />,
    )

    expect(mapbox.removed).toBe(1)
    expect(mapbox.easeTo).toHaveBeenCalledWith({ center: [16.6, 49.2] })
  })
})
