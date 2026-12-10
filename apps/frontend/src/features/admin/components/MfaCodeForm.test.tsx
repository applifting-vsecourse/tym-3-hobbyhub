import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { MfaCodeForm } from "@/features/admin/components/MfaCodeForm"

// ADR-0046: the second step of the sign-in.
describe("MfaCodeForm", () => {
  it("takes six digits from the app", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <MfaCodeForm
        isLoading={false}
        submitLabel="Ověřit"
        onSubmit={onSubmit}
      />,
    )

    await user.type(screen.getByLabelText("Kód z aplikace"), "12345")
    await user.click(screen.getByRole("button", { name: "Ověřit" }))
    expect(await screen.findByText("Zadej 6 číslic z aplikace.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText("Kód z aplikace"), "6")
    await user.click(screen.getByRole("button", { name: "Ověřit" }))
    expect(onSubmit).toHaveBeenCalledWith({ code: "123456", kind: "totp" })
  })

  it("takes a backup code instead where allowed", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <MfaCodeForm
        canUseBackupCode
        isLoading={false}
        submitLabel="Ověřit"
        onSubmit={onSubmit}
      />,
    )

    await user.click(screen.getByRole("button", { name: "Nemám telefon, použiju záložní kód" }))
    await user.type(screen.getByLabelText("Záložní kód"), " abcde-fghij ")
    await user.click(screen.getByRole("button", { name: "Ověřit" }))

    expect(onSubmit).toHaveBeenCalledWith({ code: "abcde-fghij", kind: "backup" })
  })

  it("offers no backup code where it does not belong", () => {
    render(
      <MfaCodeForm
        isLoading={false}
        submitLabel="Ověřit"
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.queryByRole("button", { name: /záložní kód/ })).toBeNull()
  })
})
