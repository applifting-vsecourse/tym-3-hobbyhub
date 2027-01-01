import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { Landing } from "@/features/landing/api/landingSchemas"
import { LandingContent } from "@/features/landing/components/LandingContent"
import { aDay, aLanding, anEvent, WEEK } from "@/features/landing/test/landingFixtures"

// Tuesday 15 Dec 2026, 18:47 in Prague.
const NOW = new Date("2026-12-15T17:47:00Z")

const render = (
  landing: Landing | undefined,
  props: Partial<Parameters<typeof LandingContent>[0]> = {},
) =>
  renderWithRouter(
    <LandingContent
      landing={landing}
      error={null}
      onRetry={vi.fn()}
      onCityChange={vi.fn()}
      search={<input type="search" />}
      now={NOW}
      {...props}
    />,
  )

const day = (name: RegExp) => screen.getByRole("button", { name })
const title = () => screen.getByRole("heading", { level: 1 })

describe("LandingContent", () => {
  it("shows the sections in the order of the design", async () => {
    await render(aLanding())

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      "Čtvrtek 17. prosince",
      "V pátek zatím nikdo nezve. Začni ty.",
      "Jak to funguje",
      "Top akce",
      "Ve tvém okolí",
      "Hraješ pravidelně? Najdi si skupinu",
      "Doplň hráče na svou akci",
    ])
  })

  it("opens on the busiest day and says so everywhere", async () => {
    await render(aLanding())

    expect(title()).toHaveTextContent("ve čtvrtek?")
    expect(day(/^Čtvrtek 17\. prosince, 3 akce/)).toHaveAttribute("aria-pressed", "true")
  })

  it("turns the title and the program to the day the visitor picks", async () => {
    await render(aLanding())

    await userEvent.click(day(/^Úterý 15\. prosince, 2 akce/))

    expect(title()).toHaveTextContent("dnes?")
    expect(screen.getByRole("heading", { name: "Úterý 15. prosince" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Akce 2026-12-15-0/ })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /Akce 2026-12-17-0/ })).not.toBeInTheDocument()
  })

  it("invites to host on an empty day, with the day filled in", async () => {
    await render(aLanding())

    await userEvent.click(day(/^Pondělí 21\. prosince, Začni ty/))

    expect(screen.getByRole("heading", { name: /^V pondělí zatím nikdo nezve/ })).toBeVisible()
    expect(screen.getByRole("link", { name: "Vypsat akci na pondělí" })).toHaveAttribute(
      "href",
      "/events/new?date=2026-12-21",
    )
  })

  it("still invites to host when no day is empty", async () => {
    await render(
      aLanding({ week: { status: "ok", days: [aDay("2026-12-15", 1), aDay("2026-12-16", 2)] } }),
    )

    expect(
      screen.getByRole("heading", { name: "Ve středu ti nic nesedí? Začni ty." }),
    ).toBeVisible()
  })

  it("says how many seats an event of the day has left", async () => {
    const events = [
      anEvent("a"),
      anEvent("b", { takenCount: 9 }),
      anEvent("c", { takenCount: 7, viewerState: "JOINED" }),
    ]
    await render(
      aLanding({
        week: { status: "ok", days: [{ date: "2026-12-15", eventCount: 5, events }] },
        top: { status: "ok", events: [] },
        near: null,
      }),
    )

    expect(screen.getByText("7 volných míst")).toBeInTheDocument()
    expect(screen.getByText("Poslední místo")).toBeInTheDocument()
    // The viewer already goes to the third one.
    expect(screen.queryByText("Poslední 3 místa")).not.toBeInTheDocument()
    expect(screen.getAllByText("Hala Žižkov, Praha 3 · začátečníci · pořádá Marek")).toHaveLength(3)
    // Only three are here; the rest is one click away.
    expect(screen.getByRole("link", { name: "Zobrazit všech 5 akcí →" })).toHaveAttribute(
      "href",
      "/events?from=2026-12-15&to=2026-12-15&free=true",
    )
  })

  it("leads from the week to every event, whatever the day", async () => {
    await render(aLanding())

    expect(screen.getByRole("link", { name: "Zobrazit vše" })).toHaveAttribute("href", "/events")
  })

  it("leaves Top akce out when there is nothing in it", async () => {
    await render(aLanding({ top: { status: "ok", events: [] } }))

    expect(screen.queryByRole("heading", { name: "Top akce" })).not.toBeInTheDocument()
  })

  it("changes the city of Ve tvém okolí and leads to all its events", async () => {
    const onCityChange = vi.fn()
    await render(aLanding(), { onCityChange })

    expect(screen.getByRole("link", { name: "Akce v okolí →" })).toHaveAttribute(
      "href",
      "/events?location=Praha",
    )
    await userEvent.click(screen.getByRole("combobox", { name: "Akce ve městě" }))
    await userEvent.click(screen.getByRole("option", { name: "Brno · 4 akce" }))
    expect(onCityChange).toHaveBeenCalledWith("Brno")
  })

  it("looks around the home of someone who told us how far they travel", async () => {
    await render(
      aLanding({
        near: {
          status: "ok",
          events: [],
          place: { mode: "radius", radiusKm: 10, city: "Praha", latitude: 50.1, longitude: 14.4 },
        },
      }),
    )

    expect(screen.getByText("Do 10 km od domova")).toBeInTheDocument()
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    expect(screen.getByText(/^Zatím tu žádná akce s volným místem není\. Jakmile/)).toBeVisible()
  })

  it("keeps the rest of the page when one section fails", async () => {
    const onRetry = vi.fn()
    await render(aLanding({ top: { status: "error", events: [] } }), { onRetry })

    const section = screen.getByRole("region", { name: "Top akce" })
    await userEvent.click(within(section).getByRole("button"))

    expect(onRetry).toHaveBeenCalledOnce()
    expect(screen.getByRole("heading", { name: "Ve tvém okolí" })).toBeInTheDocument()
  })

  it("asks about today and offers to try again when the page does not load", async () => {
    await render(undefined, { error: new Error("spadlo") })

    expect(title()).toHaveTextContent("dnes?")
    expect(screen.getByRole("alert")).toHaveTextContent("spadlo")
    expect(screen.getByRole("heading", { name: "Jak to funguje" })).toBeInTheDocument()
  })

  it("offers to try again when only the week failed", async () => {
    await render(aLanding({ week: { status: "error", days: [] } }))

    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Top akce" })).toBeInTheDocument()
  })

  it("puts the search it is given under the title", async () => {
    await render(aLanding())

    expect(screen.getByRole("searchbox")).toBeInTheDocument()
  })

  it("has a tile for each day of the week", async () => {
    await render(aLanding())

    const days = screen.getByRole("group", { name: "Akce tento týden" })
    expect(within(days).getAllByRole("button")).toHaveLength(WEEK.length)
  })
})
