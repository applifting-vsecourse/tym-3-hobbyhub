import { screen } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"
import {
  peekPremiumReturn,
  rememberPremiumReturn,
  settlePremiumReturn,
} from "@/features/premium/lib/premiumReturn"

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))

const TOAST = { id: "premium-return" }

function CoverPage() {
  return <p>{usePremiumReturn("cover", "Vyberte si obálku.") ? "otevřeno" : "zavřeno"}</p>
}

const payFor = (
  feature: Parameters<typeof rememberPremiumReturn>[0]["feature"],
  outcome: Parameters<typeof settlePremiumReturn>[0],
) => {
  rememberPremiumReturn({ path: "/", feature })
  settlePremiumReturn(outcome)
}

beforeEach(() => {
  sessionStorage.clear()
  vi.clearAllMocks()
})

describe("usePremiumReturn", () => {
  it("opens what was paid for and says so once", async () => {
    payFor("cover", "SUCCEEDED")
    await renderWithRouter(<CoverPage />)

    expect(screen.getByText("otevřeno")).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Vyberte si obálku.", TOAST)
    expect(peekPremiumReturn("/", "cover")).toBeNull()
  })

  it("opens nothing after a cancelled or failed payment, and says which", async () => {
    payFor("cover", "CANCELLED")
    const cancelled = await renderWithRouter(<CoverPage />)
    expect(screen.getByText("zavřeno")).toBeInTheDocument()
    expect(toast).toHaveBeenCalledOnce()
    cancelled.unmount()

    payFor("cover", "FAILED")
    await renderWithRouter(<CoverPage />)
    expect(screen.getByText("zavřeno")).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalledOnce()
  })

  it("leaves a payment for something else alone", async () => {
    payFor("partner", "SUCCEEDED")
    await renderWithRouter(<CoverPage />)

    expect(screen.getByText("zavřeno")).toBeInTheDocument()
    expect(toast.success).not.toHaveBeenCalled()
    expect(peekPremiumReturn("/", "partner")).not.toBeNull()
  })
})
