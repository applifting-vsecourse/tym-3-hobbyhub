import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { EventLimitOffer } from "@/features/premium/components/limits/EventLimitOffer"

it("says the limit, that nothing is lost, and lets the organizer go back to the form", async () => {
  const onOpenChange = vi.fn()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventLimitOffer
        isOpen
        onOpenChange={onOpenChange}
        limit={3}
        getDraft={vi.fn()}
        onLeave={vi.fn()}
      />
    </QueryClientProvider>,
  )

  expect(screen.getByRole("dialog", { name: "Další akce s Premium" })).toBeInTheDocument()
  expect(screen.getByText("3 ze 3")).toBeInTheDocument()
  expect(screen.getByText(/Rozepsaná akce se neztratí/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole("button", { name: "Teď ne" }))
  expect(onOpenChange).toHaveBeenCalledWith(false)
})
