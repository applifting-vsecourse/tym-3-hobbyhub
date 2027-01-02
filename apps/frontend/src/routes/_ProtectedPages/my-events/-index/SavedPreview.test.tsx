import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { SavedRemovalProvider } from "@/routes/_ProtectedPages/my-events/-shared/SavedRemovalProvider"
import { renderWithRouter } from "@/test/renderWithRouter"

import { NOW } from "@/features/event/components/my-events/myEventsFixtures"

import { SavedPreview } from "./SavedPreview"

const renderLoading = (isPageLoading: boolean) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => undefined)),
  )
  return renderWithRouter(
    <QueryClientProvider client={new QueryClient()}>
      <SavedRemovalProvider>
        <SavedPreview
          userId="u1"
          now={NOW}
          isPageLoading={isPageLoading}
        />
      </SavedRemovalProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe("SavedPreview", () => {
  it("waits without a word while the page has its own loader", async () => {
    const { container } = await renderLoading(true)

    expect(container).toBeEmptyDOMElement()
  })

  it("says that it loads once the page has nothing else to load", async () => {
    await renderLoading(false)

    expect(screen.getByRole("region", { name: "Uložené" })).toBeInTheDocument()
    expect(await screen.findByText("Načítáme vaše akce")).toBeInTheDocument()
  })
})
