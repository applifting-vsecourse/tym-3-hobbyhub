import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { GroupsMap } from "@/features/group/components/GroupsMap"

// WebGL does not exist in jsdom: a stand-in map that only remembers its handlers.
const { handlers, remove } = vi.hoisted(() => ({
  handlers: new Map<string, () => void>(),
  remove: vi.fn(),
}))

vi.mock("mapbox-gl", () => ({
  default: {
    accessToken: "",
    Map: class {
      on(name: string, handler: () => void) {
        handlers.set(name, handler)
      }
      addControl = vi.fn()
      remove = remove
    },
    AttributionControl: class {},
  },
}))

vi.mock("@/config/env", () => ({
  env: {
    VITE_API_URL: "http://api.test/api",
    VITE_BETTER_AUTH_URL: "http://api.test",
    VITE_MAPBOX_TOKEN: "test-token",
  },
}))

describe("GroupsMap", () => {
  beforeEach(() => {
    handlers.clear()
    remove.mockClear()
  })

  // A refused token fails before the map loads; it would stay grey.
  it("gives way to a message when the map cannot load", async () => {
    render(<GroupsMap groups={[]} />)
    expect(screen.getByRole("region")).toBeInTheDocument()

    handlers.get("error")?.()

    await waitFor(() => expect(screen.queryByRole("region")).not.toBeInTheDocument())
    expect(screen.getByText(/map/i)).toBeInTheDocument()
  })

  it("keeps the map when a single tile fails after it has loaded", () => {
    render(<GroupsMap groups={[]} />)

    handlers.get("load")?.()
    handlers.get("error")?.()

    expect(screen.getByRole("region")).toBeInTheDocument()
  })

  it("removes the map with the component", () => {
    const { unmount } = render(<GroupsMap groups={[]} />)

    unmount()

    expect(remove).toHaveBeenCalledOnce()
  })
})
