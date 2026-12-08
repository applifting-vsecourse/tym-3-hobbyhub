import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { MfaSetup, totpKeyOf } from "@/features/admin/components/MfaSetup"

const { enable, verifyTotp } = vi.hoisted(() => ({ enable: vi.fn(), verifyTotp: vi.fn() }))
vi.mock("@/features/admin/lib/admin-auth-client", () => ({
  adminAuthClient: { twoFactor: { enable, verifyTotp } },
}))

const TOTP_URI =
  "otpauth://totp/HobbyHub%20Administrace:jana%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DP&issuer=HobbyHub%20Administrace&digits=6&period=30"
const BACKUP_CODES = Array.from({ length: 10 }, (_, index) => `kod${index}-abcde`)

const renderSetup = () => {
  const onDone = vi.fn()
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MfaSetup onDone={onDone} />
    </QueryClientProvider>,
  )
  return { onDone, user: userEvent.setup() }
}

// ADR-0046.
describe("MfaSetup", () => {
  beforeEach(() => {
    enable.mockReset()
    verifyTotp.mockReset()
  })

  it("asks for the password, shows the QR code, the key and the backup codes, and confirms with a code", async () => {
    enable.mockResolvedValue({
      data: { method: "totp", totpURI: TOTP_URI, backupCodes: BACKUP_CODES },
      error: null,
    })
    verifyTotp.mockResolvedValue({ data: { token: "t" }, error: null })
    const { onDone, user } = renderSetup()

    await user.type(screen.getByLabelText("Heslo"), "correct-horse-battery")
    await user.click(screen.getByRole("button", { name: "Pokračovat" }))

    expect(enable).toHaveBeenCalledWith({ password: "correct-horse-battery", method: "totp" })
    expect(await screen.findByTitle("QR kód pro autentizační aplikaci")).toBeInTheDocument()
    expect(screen.getByText("JBSW Y3DP EHPK 3PXP JBSW Y3DP")).toBeInTheDocument()
    const codes = within(screen.getByRole("list", { name: "2. Ulož si záložní kódy" }))
    expect(codes.getAllByRole("listitem")).toHaveLength(10)

    await user.type(screen.getByLabelText("Kód z aplikace"), "123456")
    await user.click(screen.getByRole("button", { name: "Zapnout dvoufázové ověření" }))

    expect(verifyTotp).toHaveBeenCalledWith({ code: "123456" })
    expect(onDone).toHaveBeenCalled()
  })

  it("says when the password is wrong and stays on the first step", async () => {
    enable.mockResolvedValue({
      data: null,
      error: { code: "INVALID_PASSWORD", status: 400, message: "Invalid password" },
    })
    const { user } = renderSetup()

    await user.type(screen.getByLabelText("Heslo"), "wrong")
    await user.click(screen.getByRole("button", { name: "Pokračovat" }))

    expect(await screen.findByText("Heslo nesedí.")).toBeInTheDocument()
    expect(screen.queryByTitle("QR kód pro autentizační aplikaci")).toBeNull()
  })

  it("does not turn MFA on with a wrong code", async () => {
    enable.mockResolvedValue({
      data: { method: "totp", totpURI: TOTP_URI, backupCodes: BACKUP_CODES },
      error: null,
    })
    verifyTotp.mockResolvedValue({
      data: null,
      error: { code: "INVALID_CODE", status: 401, message: "Invalid code" },
    })
    const { onDone, user } = renderSetup()
    await user.type(screen.getByLabelText("Heslo"), "correct-horse-battery")
    await user.click(screen.getByRole("button", { name: "Pokračovat" }))

    await user.type(await screen.findByLabelText("Kód z aplikace"), "000000")
    await user.click(screen.getByRole("button", { name: "Zapnout dvoufázové ověření" }))

    expect(await screen.findByText(/Kód nesedí/)).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe("totpKeyOf", () => {
  it("reads the key from the URI in groups of four", () => {
    expect(totpKeyOf(TOTP_URI)).toBe("JBSW Y3DP EHPK 3PXP JBSW Y3DP")
  })
})
