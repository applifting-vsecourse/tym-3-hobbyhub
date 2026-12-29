import { waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { usePremiumDraftReturn } from "@/features/premium/hooks/usePremiumDraftReturn"
import {
  peekPremiumReturn,
  rememberPremiumReturn,
  settlePremiumReturn,
} from "@/features/premium/lib/premiumReturn"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const openForm = async () => {
  const result = { current: null as ReturnType<typeof usePremiumDraftReturn> }
  function FormPage() {
    result.current = usePremiumDraftReturn(
      { private: "Soukromá akce čeká", events: "Akci můžete zveřejnit" },
      "Akce zůstala, jak byla",
    )
    return null
  }
  await renderWithRouter(<FormPage />)
  return result
}

const draft = { title: "Volejbal" }

describe("usePremiumDraftReturn", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
  })

  it("gives back the draft and says that what it was for is paid, once", async () => {
    rememberPremiumReturn({ path: "/", feature: "events", draft })
    settlePremiumReturn("SUCCEEDED")

    const result = await openForm()

    expect(result.current).toEqual({ feature: "events", draft, hasPaid: true })
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Akci můžete zveřejnit", expect.anything()),
    )
    // Reloading the page starts with an empty form again.
    expect(peekPremiumReturn("/", "events")).toBeNull()
  })

  it.each(["CANCELLED", "FAILED"] as const)(
    "keeps the draft when the payment is %s",
    async (outcome) => {
      rememberPremiumReturn({ path: "/", feature: "private", draft })
      settlePremiumReturn(outcome)

      const result = await openForm()

      expect(result.current).toEqual({ feature: "private", draft, hasPaid: false })
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Akce zůstala, jak byla", expect.anything()),
      )
    },
  )

  it("has nothing for someone who just opened the form, or paid for something else", async () => {
    rememberPremiumReturn({ path: "/", feature: "groups", draft })
    settlePremiumReturn("SUCCEEDED")

    const result = await openForm()

    expect(result.current).toBeNull()
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
