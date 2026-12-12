import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError } from "ky"

import { i18n } from "@/i18n"
import { api } from "@/lib/api-client"
import { renderWithRouter } from "@/test/renderWithRouter"

import { LegalDocumentPage } from "@/features/legal/components/LegalDocumentPage"

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn() } }))

const NEW = { version: "2027-02", effectiveFrom: "2027-02-01" }
const OLD = { version: "2026-12", effectiveFrom: "2026-12-12" }
const texts = {
  contentCs: "> Pracovní návrh\n\n## Pravidla\n\nViz [zásady](/privacy).",
  contentEn: "## Rules\n\nIn English.",
}

const answer = (body: unknown) =>
  vi.mocked(api.get).mockReturnValue({ json: () => Promise.resolve(body) } as never)
const fail = (status: number) =>
  vi.mocked(api.get).mockReturnValue({
    json: () =>
      Promise.reject(
        new HTTPError(new Response(null, { status }), new Request("http://x"), {} as never),
      ),
  } as never)

const renderPage = (version?: string) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <LegalDocumentPage
        type="TERMS"
        title="Podmínky používání"
        route="/terms"
        version={version}
      />
    </QueryClientProvider>,
  )

describe("LegalDocumentPage", () => {
  beforeEach(() => vi.mocked(api.get).mockReset())
  afterEach(() => act(() => i18n.changeLanguage("cs")))

  it("shows the valid version with its date and text", async () => {
    answer({ ...OLD, ...texts, versions: [OLD] })
    await renderPage()

    expect(await screen.findByText("Verze 2026-12, platí od 12. prosince 2026")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Podmínky používání")
    expect(screen.getByRole("heading", { level: 2, name: "Pravidla" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "zásady" })).toHaveAttribute("href", "/privacy")
    // One version: nothing to choose from.
    expect(screen.queryByRole("heading", { name: "Všechny verze" })).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith("legal-documents/TERMS", { searchParams: {} })
  })

  it("follows the language of the app", async () => {
    answer({ ...OLD, ...texts, versions: [OLD] })
    await renderPage()
    await screen.findByText("Pravidla")

    await act(() => i18n.changeLanguage("en"))

    expect(screen.getByText("In English.")).toBeInTheDocument()
    expect(screen.queryByText("Pravidla")).not.toBeInTheDocument()
  })

  it("says that an older version no longer applies and lists them all", async () => {
    answer({ ...OLD, ...texts, versions: [NEW, OLD] })
    await renderPage("2026-12")

    expect(await screen.findByText("Čtete starší verzi, která už neplatí.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zobrazit platnou verzi" })).toHaveAttribute(
      "href",
      "/terms",
    )
    const versions = within(screen.getByRole("region", { name: "Všechny verze" }))
    expect(versions.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/terms",
      "/terms?version=2026-12",
    ])
    expect(api.get).toHaveBeenCalledWith("legal-documents/TERMS", {
      searchParams: { version: "2026-12" },
    })
  })

  it("leads from a version that does not exist to the valid one", async () => {
    fail(404)
    await renderPage("1999-01")

    expect(await screen.findByText("Tuto verzi dokumentu neznáme.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zobrazit platnou verzi" })).toBeInTheDocument()
  })

  it("offers another try when the document does not load", async () => {
    fail(500)
    await renderPage()
    await screen.findByText("Dokument se nepodařilo načíst.")

    answer({ ...OLD, ...texts, versions: [OLD] })
    await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }))

    expect(await screen.findByText("Pravidla")).toBeInTheDocument()
  })
})
