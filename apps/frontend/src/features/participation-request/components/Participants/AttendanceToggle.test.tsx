import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { setAttendance } from "@/features/participation-request/api/setAttendance"
import { AttendanceToggle } from "@/features/participation-request/components/Participants/AttendanceToggle"

vi.mock("@/features/participation-request/api/setAttendance", () => ({
  setAttendance: vi.fn(),
}))

const renderToggle = (hasAttended: boolean | null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AttendanceToggle
        eventId="e1"
        participationId="p1"
        name="Eva"
        hasAttended={hasAttended}
      />
    </QueryClientProvider>,
  )

const sent = () => vi.mocked(setAttendance).mock.calls.map(([input]) => input.hasAttended)

describe("AttendanceToggle", () => {
  beforeEach(() => vi.mocked(setAttendance).mockReset().mockResolvedValue())

  it("saves that the person did not come", async () => {
    renderToggle(null)

    await userEvent.click(screen.getByRole("radio", { name: "Nepřišel" }))

    expect(sent()).toEqual([false])
  })

  it("takes the mark back when the chosen one is pressed again", async () => {
    renderToggle(true)

    await userEvent.click(screen.getByRole("radio", { name: "Přišel" }))

    expect(sent()).toEqual([null])
  })
})
