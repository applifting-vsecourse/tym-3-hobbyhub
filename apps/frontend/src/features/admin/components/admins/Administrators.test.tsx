import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { renderWithRouter } from "@/test/renderWithRouter"

import { administratorsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import type { Administrator } from "@/features/admin/api/adminSchemas"
import { Administrators } from "@/features/admin/components/admins/Administrators"
import { useAdminSession } from "@/features/admin/hooks/useAdminSession"

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/features/admin/lib/admin-api", () => ({ adminApi: { post } }))
vi.mock("@/features/admin/hooks/useAdminSession", () => ({ useAdminSession: vi.fn() }))

const anAdministrator = (overrides: Partial<Administrator>): Administrator => ({
  id: "a2",
  name: "Petr Svoboda",
  email: "petr@example.com",
  createdAt: new Date("2026-11-01T10:00:00Z"),
  status: "ACTIVE",
  mfaEnabled: true,
  createdBy: { id: "a1", name: "Jana Nováková" },
  deactivatedAt: null,
  deactivatedBy: null,
  ...overrides,
})

const me = anAdministrator({
  id: "a1",
  name: "Jana Nováková",
  email: "jana@example.com",
  createdBy: null,
})

const renderPage = async (administrators: Administrator[]) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(administratorsQueryOptions().queryKey, administrators)
  const result = await renderWithRouter(
    <QueryClientProvider client={queryClient}>
      <Administrators />
    </QueryClientProvider>,
  )
  return { ...result, queryClient }
}

// The phone layout repeats every row; the table is what these tests read.
const rowOf = (name: string) => {
  const table = screen.getByRole("table", { name: "Správci" })
  const row = within(table)
    .getAllByRole("row")
    .find((candidate) => within(candidate).queryByText(name))
  if (!row) throw new Error(`No row for ${name}`)
  return within(row)
}

describe("Administrators", () => {
  beforeEach(() => {
    post.mockReset()
    vi.mocked(useAdminSession).mockReturnValue({
      administrator: { id: me.id, name: me.name, email: me.email },
    })
  })

  it("never offers removing oneself, nor the last active administrator", async () => {
    await renderPage([me, anAdministrator({ status: "INVITED" })])

    expect(rowOf("Jana Nováková").getByText("To jste vy")).toBeInTheDocument()
    expect(rowOf("Jana Nováková").queryByRole("button", { name: "Odebrat" })).toBeNull()
    expect(rowOf("Petr Svoboda").getByRole("button", { name: "Zrušit pozvánku" })).toBeEnabled()
  })

  it("keeps the last active colleague", async () => {
    vi.mocked(useAdminSession).mockReturnValue({
      administrator: { id: "someone-else", name: "X", email: "x@example.com" },
    })
    await renderPage([me])

    expect(rowOf("Jana Nováková").getByText("Poslední aktivní správce")).toBeInTheDocument()
  })

  it("shows who added and removed whom, and what can be done with each", async () => {
    await renderPage([
      me,
      anAdministrator({ status: "INVITED" }),
      anAdministrator({
        id: "a3",
        name: "Eva Malá",
        status: "DEACTIVATED",
        deactivatedAt: new Date("2026-11-10T10:00:00Z"),
        deactivatedBy: { id: "a1", name: "Jana Nováková" },
      }),
    ])

    expect(rowOf("Jana Nováková").getByText(/^server, /)).toBeInTheDocument()
    expect(rowOf("Petr Svoboda").getByText("Pozvaný")).toBeInTheDocument()
    expect(
      rowOf("Petr Svoboda").getByRole("button", { name: "Poslat pozvánku znovu" }),
    ).toBeEnabled()
    expect(rowOf("Eva Malá").getByText("Odebraný")).toBeInTheDocument()
    // Jana added her and removed her: both columns name her.
    expect(rowOf("Eva Malá").getAllByText(/^Jana Nováková, /)).toHaveLength(2)
    expect(rowOf("Eva Malá").getByRole("button", { name: "Obnovit přístup" })).toBeEnabled()
  })

  it("removes a colleague only after confirming", async () => {
    const user = userEvent.setup()
    const colleague = anAdministrator({})
    post.mockReturnValue({
      json: () => Promise.resolve({ ...colleague, status: "DEACTIVATED" }),
    })
    await renderPage([me, colleague])

    await user.click(rowOf("Petr Svoboda").getByRole("button", { name: "Odebrat" }))
    expect(post).not.toHaveBeenCalled()

    const dialog = await screen.findByRole("dialog", { name: "Odebrat správce Petr Svoboda?" })
    await user.click(within(dialog).getByRole("button", { name: "Odebrat" }))

    expect(post).toHaveBeenCalledWith("administrators/a2/deactivate")
  })

  // ADR-0046.
  it("shows who has MFA and resets a colleague's only after confirming, never one's own", async () => {
    const user = userEvent.setup()
    const colleague = anAdministrator({})
    const newcomer = anAdministrator({ id: "a3", name: "Eva Malá", mfaEnabled: false })
    post.mockReturnValue({
      json: () => Promise.resolve({ ...colleague, mfaEnabled: false }),
    })
    await renderPage([me, colleague, newcomer])

    expect(rowOf("Petr Svoboda").getByText("Zapnuté")).toBeInTheDocument()
    expect(rowOf("Eva Malá").getByText("Nenastavené")).toBeInTheDocument()
    expect(rowOf("Jana Nováková").queryByRole("button", { name: "Zrušit ověření" })).toBeNull()
    expect(rowOf("Eva Malá").queryByRole("button", { name: "Zrušit ověření" })).toBeNull()

    await user.click(rowOf("Petr Svoboda").getByRole("button", { name: "Zrušit ověření" }))
    expect(post).not.toHaveBeenCalled()

    const dialog = await screen.findByRole("dialog", {
      name: "Zrušit dvoufázové ověření správci Petr Svoboda?",
    })
    await user.click(within(dialog).getByRole("button", { name: "Zrušit ověření" }))

    expect(post).toHaveBeenCalledWith("administrators/a2/mfa-reset")
  })
})
