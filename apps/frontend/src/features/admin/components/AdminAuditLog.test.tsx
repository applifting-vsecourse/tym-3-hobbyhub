import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { renderWithRouter } from "@/test/renderWithRouter"

import { administratorsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import type { Administrator } from "@/features/admin/api/adminSchemas"
import { auditLogQueryOptions } from "@/features/admin/api/auditLogQueryOptions"
import {
  auditLogPageSchema,
  type AuditLogEntry,
  type AuditLogFilter,
} from "@/features/admin/api/auditLogSchemas"
import { AdminAuditLog } from "@/features/admin/components/AdminAuditLog"

vi.mock("@/features/admin/lib/admin-api", () => ({ adminApi: { get: vi.fn() } }))

const ALL: AuditLogFilter = { offset: 0 }

const anEntry = (overrides: Partial<AuditLogEntry> = {}): AuditLogEntry => ({
  id: "l1",
  createdAt: new Date("2030-01-01T10:00:00Z"),
  admin: { id: "a1", name: "Jana" },
  action: "EVENT_HIDDEN",
  targetType: "EVENT",
  targetId: "e1",
  description: "Podvodná akce",
  ...overrides,
})

const anAdministrator = (overrides: Partial<Administrator> = {}): Administrator => ({
  id: "a1",
  name: "Jana",
  email: "jana@example.com",
  createdAt: new Date("2030-01-01T10:00:00Z"),
  status: "ACTIVE",
  mfaEnabled: true,
  createdBy: null,
  deactivatedAt: null,
  deactivatedBy: null,
  ...overrides,
})

const renderLog = async (
  page: { items: AuditLogEntry[]; total: number },
  filter: AuditLogFilter = ALL,
) => {
  const onChange = vi.fn()
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(auditLogQueryOptions(filter).queryKey, page)
  queryClient.setQueryData(administratorsQueryOptions().queryKey, [
    anAdministrator(),
    anAdministrator({ id: "a2", name: "Petr", email: "petr@example.com" }),
  ])
  await renderWithRouter(
    <QueryClientProvider client={queryClient}>
      <AdminAuditLog
        filter={filter}
        onChange={onChange}
      />
    </QueryClientProvider>,
  )
  return { onChange, user: userEvent.setup() }
}

// ADR-0010.
describe("AdminAuditLog", () => {
  it("shows who did what to which target, with the reason", async () => {
    await renderLog({
      items: [
        anEntry(),
        anEntry({
          id: "l2",
          admin: { id: "a2", name: "Petr" },
          action: "ADMINISTRATOR_DEACTIVATED",
          targetType: "ADMINISTRATOR",
          targetId: "a3",
          description: "Karel",
        }),
      ],
      total: 2,
    })

    const table = within(screen.getByRole("table", { name: "Záznam zásahů" }))
    expect(table.getByText("Skrytí akce")).toBeInTheDocument()
    expect(table.getByRole("link", { name: "Akce" })).toHaveAttribute("href", "/admin/events/e1")
    expect(table.getByText("Podvodná akce")).toBeInTheDocument()
    expect(table.getByText("Odebrání přístupu správci")).toBeInTheDocument()
    expect(table.getByRole("link", { name: "Správce" })).toHaveAttribute(
      "href",
      "/admin/administrators",
    )
    expect(table.getByText("Karel")).toBeInTheDocument()
    expect(table.getByText("Petr")).toBeInTheDocument()
  })

  it("shows a colleague's MFA reset as the server sends it", async () => {
    const page = auditLogPageSchema.parse({
      items: [
        {
          id: "l3",
          createdAt: "2030-01-01T10:00:00.000Z",
          admin: { id: "a1", name: "Jana" },
          action: "ADMINISTRATOR_MFA_RESET",
          targetType: "ADMINISTRATOR",
          targetId: "a2",
          description: "Petr",
        },
      ],
      total: 1,
    })
    await renderLog(page)

    const table = within(screen.getByRole("table", { name: "Záznam zásahů" }))
    expect(table.getByText("Zrušení dvoufázového ověření správci")).toBeInTheDocument()
    expect(table.getByText("Petr")).toBeInTheDocument()
  })

  it("says what would appear in an empty log", async () => {
    await renderLog({ items: [], total: 0 })

    expect(screen.getByText(/Tady se objeví každý zásah správce/)).toBeInTheDocument()
  })

  it("says nothing matches a narrower filter", async () => {
    await renderLog({ items: [], total: 0 }, { adminId: "a2", offset: 0 })

    expect(screen.getByText("Tomuto filtru neodpovídá žádný zásah.")).toBeInTheDocument()
  })

  it("filters by target and by administrator, from the first page", async () => {
    const { onChange, user } = await renderLog({ items: [anEntry()], total: 1 }, { offset: 20 })

    await user.click(screen.getByRole("combobox", { name: "Čeho se týká" }))
    await user.click(await screen.findByRole("option", { name: "Správců" }))
    expect(onChange).toHaveBeenLastCalledWith({ targetType: "ADMINISTRATOR", offset: 0 })

    await user.click(screen.getByRole("combobox", { name: "Kdo zasáhl" }))
    await user.click(await screen.findByRole("option", { name: "Petr" }))
    expect(onChange).toHaveBeenLastCalledWith({ adminId: "a2", offset: 0 })
  })
})
