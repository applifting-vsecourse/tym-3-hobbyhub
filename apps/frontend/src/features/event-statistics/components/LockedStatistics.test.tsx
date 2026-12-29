import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { LockedStatistics } from "@/features/event-statistics/components/LockedStatistics"

describe("LockedStatistics", () => {
  it("offers to unlock them", async () => {
    const onUnlock = vi.fn()
    render(<LockedStatistics onUnlock={onUnlock} />)

    await userEvent.click(
      screen.getByRole("button", { name: "Odemknout statistiky (funkce Premium)" }),
    )

    expect(onUnlock).toHaveBeenCalledOnce()
  })

  it("never passes the made-up numbers for real ones to a screen reader", () => {
    render(<LockedStatistics onUnlock={vi.fn()} />)

    expect(screen.getByText("240").closest("[aria-hidden]")).not.toBeNull()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.getByText(/Kolik lidí si akci otevřelo/)).toBeInTheDocument()
  })
})
