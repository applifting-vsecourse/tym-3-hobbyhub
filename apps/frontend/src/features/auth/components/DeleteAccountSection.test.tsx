import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { DeleteAccountSection } from "@/features/auth/components/DeleteAccountSection"

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

type Sent = { method: string; url: string; body: unknown }

// GET account/deletion answers with `check`; the deletion with `deletion`.
const server = (
  check: unknown,
  deletion: () => Response = () => new Response(null, { status: 204 }),
) => {
  const sent: Sent[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const body: unknown = request.method === "POST" ? await request.clone().json() : null
      sent.push({ method: request.method, url: request.url, body })
      if (request.url.endsWith("/account/deletion") && request.method === "GET") {
        return json(200, check)
      }
      if (request.url.endsWith("/account/deletion") && request.method === "POST") {
        return deletion()
      }
      // The session after the deletion: nobody.
      return json(200, null)
    }),
  )
  return sent
}

const renderSection = () =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DeleteAccountSection />
    </QueryClientProvider>,
  )

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Smazat účet" }))
}

describe("DeleteAccountSection", () => {
  it("deletes the account after the password", async () => {
    const user = userEvent.setup()
    const sent = server({ method: "PASSWORD", blockers: [] })
    await renderSection()
    await open(user)

    await user.type(await screen.findByLabelText("Pro potvrzení zadejte své heslo"), "tajne-heslo")
    await user.click(screen.getByRole("button", { name: "Smazat účet natrvalo" }))

    await waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({ method: "POST", body: { password: "tajne-heslo" } }),
      ),
    )
  })

  it("says when the password does not match", async () => {
    const user = userEvent.setup()
    server({ method: "PASSWORD", blockers: [] }, () => json(400, apiErrorBody(["WRONG_PASSWORD"])))
    await renderSection()
    await open(user)

    await user.type(await screen.findByLabelText("Pro potvrzení zadejte své heslo"), "spatne")
    await user.click(screen.getByRole("button", { name: "Smazat účet natrvalo" }))

    expect(await screen.findByText("Heslo nesouhlasí. Účet zůstal, jak byl.")).toBeInTheDocument()
  })

  it("asks a Google-only account for the word SMAZAT", async () => {
    const user = userEvent.setup()
    const sent = server({ method: "CONFIRMATION_WORD", blockers: [] })
    await renderSection()
    await open(user)

    const field = await screen.findByLabelText("Pro potvrzení napište SMAZAT")
    await user.type(field, "ano")
    await user.click(screen.getByRole("button", { name: "Smazat účet natrvalo" }))
    expect(await screen.findByText("Napište přesně slovo SMAZAT.")).toBeInTheDocument()
    expect(sent.some((request) => request.method === "POST")).toBe(false)

    await user.clear(field)
    await user.type(field, "smazat")
    await user.click(screen.getByRole("button", { name: "Smazat účet natrvalo" }))
    await waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({ method: "POST", body: { confirmation: "smazat" } }),
      ),
    )
  })

  it("lists what the person alone organizes instead of the form", async () => {
    const user = userEvent.setup()
    server({
      method: "PASSWORD",
      blockers: [
        { kind: "EVENT", id: "e1", name: "Florbal v Karlíně", startAt: "2030-01-10T18:00:00.000Z" },
        { kind: "GROUP", id: "g1", name: "Florbalisté", startAt: null },
      ],
    })
    await renderSection()
    await open(user)

    expect(await screen.findByRole("link", { name: "Florbal v Karlíně" })).toHaveAttribute(
      "href",
      "/events/e1",
    )
    expect(screen.getByRole("link", { name: "Florbalisté" })).toHaveAttribute("href", "/groups/g1")
    expect(screen.queryByLabelText("Pro potvrzení zadejte své heslo")).not.toBeInTheDocument()
  })

  it("tells the person to wait while a payment is not settled", async () => {
    const user = userEvent.setup()
    server({
      method: "PASSWORD",
      blockers: [{ kind: "PAYMENT", id: "pay1", name: "Premium", startAt: null }],
    })
    await renderSection()
    await open(user)

    expect(await screen.findByText("Probíhající platba za Premium")).toBeInTheDocument()
    expect(screen.getByText(/Platbu ještě nedořešila platební brána/)).toBeInTheDocument()
    expect(screen.queryByLabelText("Pro potvrzení zadejte své heslo")).not.toBeInTheDocument()
  })

  it("shows the list when something got in the way meanwhile", async () => {
    const user = userEvent.setup()
    server({ method: "PASSWORD", blockers: [] }, () =>
      json(
        409,
        apiErrorBody(["DELETION_BLOCKED"], {
          status: 409,
          details: {
            blockers: [{ kind: "GROUP", id: "g1", name: "Florbalisté", startAt: null }],
          },
        }),
      ),
    )
    await renderSection()
    await open(user)

    await user.type(await screen.findByLabelText("Pro potvrzení zadejte své heslo"), "tajne-heslo")
    await user.click(screen.getByRole("button", { name: "Smazat účet natrvalo" }))

    expect(await screen.findByRole("link", { name: "Florbalisté" })).toBeInTheDocument()
  })
})
