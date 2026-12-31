import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { ApprovalMode } from "@/features/participation-request/api/participationRequestSchemas"
import { JoinRefusedError } from "@/features/participation-request/api/requestToJoin"
import {
  ParticipationRequestSheet,
  type RequestSheetStep,
} from "@/features/participation-request/components/ParticipationRequestSheet"

const { requestToJoin, withdrawRequest, onSeatTaken, toast } = vi.hoisted(() => ({
  requestToJoin: vi.fn(),
  onSeatTaken: vi.fn(),
  withdrawRequest: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/features/participation-request/api/requestToJoin", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestToJoin,
}))
vi.mock("@/features/participation-request/api/withdrawRequest", () => ({ withdrawRequest }))
vi.mock("sonner", () => ({ toast }))

// jsdom has no matchMedia; pretend to be a desktop so the sheet renders as a dialog.
beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

beforeEach(() => {
  requestToJoin.mockReset()
  withdrawRequest.mockReset()
  onSeatTaken.mockReset()
  toast.success.mockReset()
  toast.error.mockReset()
})

const pending = {
  id: "r1",
  eventId: "e1",
  status: "PENDING" as const,
  message: null,
  requestedAt: new Date(),
  decisionMessage: null,
  isSubstitute: false,
}

// The page owns the step; this stands in for it.
function Page({
  initialStep,
  approvalMode,
  willBeSubstitute = false,
  willNextBeSubstitute = willBeSubstitute,
}: {
  initialStep: RequestSheetStep | null
  approvalMode: ApprovalMode
  willBeSubstitute?: boolean
  willNextBeSubstitute?: boolean
}) {
  const [step, setStep] = useState(initialStep)
  const [hasEventChanged, setHasEventChanged] = useState(false)
  return (
    <>
      <p>krok: {step ?? "zavřeno"}</p>
      <ParticipationRequestSheet
        eventId="e1"
        event={{
          title: "Čtvrteční florbal",
          day: "15. 10.",
          time: "čt 19:00",
          place: "ZŠ Kobylisy, Praha 8, Pokročilí",
          taken: 7,
          min: 8,
          max: 10,
        }}
        applicant={{
          name: "Deep Duck Thoughts",
          image: null,
          bio: "Hraju florbal od školy.",
          hasVerifiedEmail: true,
        }}
        approvalMode={approvalMode}
        willBeSubstitute={hasEventChanged ? willNextBeSubstitute : willBeSubstitute}
        step={step}
        onStepChange={setStep}
        onChange={() => {
          setHasEventChanged(true)
          return Promise.resolve()
        }}
        onSeatTaken={onSeatTaken}
        gearPrompt={<p>Reklama na výbavu</p>}
      />
    </>
  )
}

const renderSheet = (
  initialStep: RequestSheetStep | null,
  approvalMode: ApprovalMode = "MANUAL",
  willBeSubstitute = false,
  willNextBeSubstitute = willBeSubstitute,
) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <Page
        initialStep={initialStep}
        approvalMode={approvalMode}
        willBeSubstitute={willBeSubstitute}
        willNextBeSubstitute={willNextBeSubstitute}
      />
    </QueryClientProvider>,
  )

const messageField = () => screen.findByLabelText("Zpráva organizátorovi (nepovinné)")

describe("ParticipationRequestSheet", () => {
  it("shows the event and what the organizer will see", async () => {
    await renderSheet("form")

    const dialog = await screen.findByRole("dialog", { name: "Požádat o účast" })
    expect(within(dialog).getByText("Čtvrteční florbal")).toBeInTheDocument()
    expect(within(dialog).getByText("ZŠ Kobylisy, Praha 8, Pokročilí")).toBeInTheDocument()
    expect(within(dialog).getByText("Organizátor uvidí")).toBeInTheDocument()
    expect(within(dialog).getByText("Deep Duck Thoughts")).toBeInTheDocument()
    expect(within(dialog).getByText("Ověřený e-mail")).toBeInTheDocument()
    expect(within(dialog).getByText("Hraju florbal od školy.")).toBeInTheDocument()
    expect(
      within(dialog).getByText("Kontakt, poloha, věk ani pohlaví organizátor neuvidí."),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        "Organizátor žádost schválí ručně. Zrušit ji můžeš, dokud ji nevyřídí.",
      ),
    ).toBeInTheDocument()
    // The rule for cancelling a seat, before asking.
    expect(
      within(dialog).getByText(
        "Účast můžeš zrušit kdykoli před začátkem akce, organizátorovi napíšeš proč.",
      ),
    ).toBeInTheDocument()
  })

  // Following it must not throw away what is already typed.
  it("opens the safety advice in a new tab and says so", async () => {
    await renderSheet("form")

    expect(
      await screen.findByRole("link", { name: /Zásady bezpečného setkání.*v novém okně/ }),
    ).toHaveAttribute("target", "_blank")
  })

  // The message is sent once; the rest is arranged after approval.
  it("says the message is one-off and how to talk to the organizer later", async () => {
    await renderSheet("form")

    expect(await messageField()).toHaveAccessibleDescription(
      "Zprávu pošleš jednou se žádostí a později ji upravit nejde. Další domluva proběhne po schválení přes kontakt nebo chat, pokud ho organizátor uvede.",
    )
  })

  it("does not mention approval in the hint when seats are given automatically", async () => {
    await renderSheet("form", "AUTOMATIC")

    expect(await messageField()).toHaveAccessibleDescription(
      "Zprávu pošleš jednou se žádostí a později ji upravit nejde. Další domluva proběhne přes kontakt nebo chat, pokud ho organizátor uvede.",
    )
  })

  it("sends the trimmed message and shows the request as sent", async () => {
    requestToJoin.mockResolvedValue({ ...pending, message: "Hraju třetím rokem." })
    await renderSheet("form")

    await userEvent.type(
      await screen.findByLabelText("Zpráva organizátorovi (nepovinné)"),
      "  Hraju třetím rokem.  ",
    )
    await userEvent.click(screen.getByRole("button", { name: "Odeslat žádost" }))

    const sent = await screen.findByRole("dialog", { name: "Žádost je odeslaná" })
    expect(requestToJoin.mock.calls[0]?.[0]).toEqual({
      eventId: "e1",
      message: "Hraju třetím rokem.",
    })
    expect(within(sent).getByText("Čeká na schválení")).toBeInTheDocument()
    expect(within(sent).getByRole("link", { name: "Najít další akce" })).toHaveAttribute(
      "href",
      "/events",
    )
  })

  it.each(["sent", "joined"] as const)("shows the ad for gear once it is %s", async (step) => {
    await renderSheet(step)

    expect(await screen.findByText("Reklama na výbavu")).toBeInTheDocument()
  })

  it("keeps the ad out of the form", async () => {
    await renderSheet("form")

    await messageField()
    expect(screen.queryByText("Reklama na výbavu")).not.toBeInTheDocument()
  })

  it("sends a request without a message", async () => {
    requestToJoin.mockResolvedValue(pending)
    await renderSheet("form")

    await userEvent.click(await screen.findByRole("button", { name: "Odeslat žádost" }))

    await screen.findByRole("dialog", { name: "Žádost je odeslaná" })
    expect(requestToJoin.mock.calls[0]?.[0]).toEqual({ eventId: "e1", message: undefined })
  })

  // The limit counts like the server and the database: code points, after
  // trimming the same whitespace.
  it.each([
    ["an emoji as one character", "🏐".repeat(500), "🏐".repeat(500)],
    ["nothing of the whitespace around", `\n  ${"a".repeat(500)} \t\n`, "a".repeat(500)],
    ["a line break inside as one character", `${"a".repeat(250)}\n${"a".repeat(249)}`, null],
  ])("counts %s", async (_, typed, sent) => {
    requestToJoin.mockResolvedValue(pending)
    await renderSheet("form")

    await userEvent.click(await messageField())
    await userEvent.paste(typed)
    await userEvent.click(screen.getByRole("button", { name: "Odeslat žádost" }))

    await screen.findByRole("dialog", { name: "Žádost je odeslaná" })
    expect(requestToJoin.mock.calls[0]?.[0]).toEqual({
      eventId: "e1",
      message: sent ?? typed,
    })
  })

  it.each([["a".repeat(501)], ["🏐".repeat(501)], [`${"a".repeat(250)}\n${"a".repeat(250)}`]])(
    "stops a message over the limit before sending",
    async (typed) => {
      await renderSheet("form")

      await userEvent.click(await messageField())
      await userEvent.paste(typed)
      await userEvent.click(screen.getByRole("button", { name: "Odeslat žádost" }))

      expect(await screen.findByText("Zpráva může mít nejvýš 500 znaků.")).toBeInTheDocument()
      expect(requestToJoin).not.toHaveBeenCalled()
    },
  )

  it.each([
    ["EVENT_FULL", "Akce je plná, o účast se nedá žádat."],
    ["ALREADY_REQUESTED", "O účast na této akci už žádáš."],
    ["EVENT_FINISHED", "Akce už proběhla, o účast se nedá žádat."],
  ] as const)("says why the server refused with %s", async (violation, text) => {
    requestToJoin.mockRejectedValue(new JoinRefusedError([violation]))
    await renderSheet("form")

    await userEvent.click(await screen.findByRole("button", { name: "Odeslat žádost" }))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: "Požádat o účast" })).toBeInTheDocument()
  })

  it("withdraws the request from the sent step only after confirming", async () => {
    requestToJoin.mockResolvedValue(pending)
    withdrawRequest.mockResolvedValue(undefined)
    await renderSheet("form")

    await userEvent.click(await screen.findByRole("button", { name: "Odeslat žádost" }))
    const sent = await screen.findByRole("dialog", { name: "Žádost je odeslaná" })
    await userEvent.click(within(sent).getByRole("button", { name: "Zrušit žádost" }))
    const confirm = await screen.findByRole("dialog", { name: "Zrušit žádost o účast?" })
    expect(withdrawRequest).not.toHaveBeenCalled()

    await userEvent.click(within(confirm).getByRole("button", { name: "Zrušit žádost" }))

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Žádost zrušena"))
    expect(withdrawRequest.mock.calls[0]?.[0]).toBe("e1")
    expect(screen.getByText("krok: zavřeno")).toBeInTheDocument()
  })

  describe("with automatic approval", () => {
    it("offers to take the seat at once", async () => {
      await renderSheet("form", "AUTOMATIC")

      const dialog = await screen.findByRole("dialog", { name: "Obsadit místo" })
      expect(
        within(dialog).getByText("Místo získáš hned, organizátor ho nemusí schvalovat."),
      ).toBeInTheDocument()
      expect(within(dialog).getByRole("button", { name: "Obsadit místo" })).toBeInTheDocument()
    })

    it("shows the seat taken when the server approved it", async () => {
      requestToJoin.mockResolvedValue({ ...pending, status: "APPROVED" })
      await renderSheet("form", "AUTOMATIC")

      await userEvent.click(await screen.findByRole("button", { name: "Obsadit místo" }))

      const joined = await screen.findByRole("dialog", { name: "Máš místo" })
      expect(onSeatTaken).toHaveBeenCalledOnce()
      expect(within(joined).getByText("Schváleno")).toBeInTheDocument()
      expect(within(joined).getByText("Organizátor uvidí, že jdeš.")).toBeInTheDocument()
      expect(
        within(joined).queryByRole("button", { name: "Zrušit žádost" }),
      ).not.toBeInTheDocument()

      await userEvent.click(within(joined).getByRole("button", { name: "Zavřít" }))
      expect(screen.getByText("krok: zavřeno")).toBeInTheDocument()
    })

    it("says why the seat could not be taken", async () => {
      requestToJoin.mockRejectedValue(new Error("network"))
      await renderSheet("form", "AUTOMATIC")

      await userEvent.click(await screen.findByRole("button", { name: "Obsadit místo" }))

      expect(
        await screen.findByText("Místo se nepodařilo obsadit. Zkus to znovu."),
      ).toBeInTheDocument()
    })
  })

  // ADR-0051: the event is full, so sending makes a substitute.
  describe("as a substitute", () => {
    it("says a full event makes them a substitute", async () => {
      await renderSheet("form", "AUTOMATIC", true)

      const dialog = await screen.findByRole("dialog", { name: "Přihlásit se jako náhradník" })
      expect(within(dialog).getByText(/^Akce je plná\. Budeš náhradník/)).toBeInTheDocument()
      expect(within(dialog).getByRole("button", { name: "Přihlásit se" })).toBeInTheDocument()
    })

    it("shows the place in the line once the server took it", async () => {
      requestToJoin.mockResolvedValue({ ...pending, status: "APPROVED", isSubstitute: true })
      await renderSheet("form", "AUTOMATIC", true)

      await userEvent.click(await screen.findByRole("button", { name: "Přihlásit se" }))

      const joined = await screen.findByRole("dialog", { name: "Jsi náhradník" })
      expect(within(joined).getByText("Náhradník")).toBeInTheDocument()
    })

    // After joining, the event is read again and offers the next person
    // something else than this one got.
    it("says they have the seat when they took the last one", async () => {
      requestToJoin.mockResolvedValue({ ...pending, status: "APPROVED" })
      await renderSheet("form", "AUTOMATIC", false, true)

      await userEvent.click(await screen.findByRole("button", { name: "Obsadit místo" }))

      const joined = await screen.findByRole("dialog", { name: "Máš místo" })
      expect(within(joined).getByText("Schváleno")).toBeInTheDocument()
    })

    it("says they are a substitute when they were the last one to fit", async () => {
      requestToJoin.mockResolvedValue({ ...pending, status: "APPROVED", isSubstitute: true })
      await renderSheet("form", "AUTOMATIC", true, false)

      await userEvent.click(await screen.findByRole("button", { name: "Přihlásit se" }))

      const joined = await screen.findByRole("dialog", { name: "Jsi náhradník" })
      expect(within(joined).getByText("Náhradník")).toBeInTheDocument()
      // A place in the line is no seat.
      expect(onSeatTaken).not.toHaveBeenCalled()
    })

    it("asks the organizer of a manual event", async () => {
      await renderSheet("form", "MANUAL", true)

      expect(
        await screen.findByRole("dialog", { name: "Požádat o místo náhradníka" }),
      ).toBeInTheDocument()
    })
  })
})
