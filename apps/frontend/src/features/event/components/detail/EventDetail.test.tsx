import { screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { EventDetail } from "@/features/event/components/detail/EventDetail"

const NOW = new Date(2026, 9, 22, 8, 0)

const event = (overrides: Partial<EventDetailData> = {}): EventDetailData => ({
  id: "e1",
  title: "Čtvrteční florbal",
  imageUrl: null,
  startAt: new Date(2026, 9, 22, 19, 0),
  endAt: new Date(2026, 9, 22, 20, 30),
  venueType: "PLACE",
  isAddressPublic: true,
  placeName: "ZŠ Kobylisy",
  district: "Praha 8",
  city: "Praha",
  level: "Pokročilí",
  latitude: 50.1297,
  longitude: 14.4421,
  approximateRadiusM: null,
  distanceKm: null,
  activity: { id: "a1", name: "Florbal", icon: "florbal" },
  minParticipants: 8,
  maxParticipants: 10,
  takenCount: 5,
  description: "Přátelský zápas v tělocvičně.",
  equipment: "Hokejka a sálová obuv",
  contributionAmount: 80,
  isPromoted: false,
  isTopped: false,
  contributionNote: null,
  status: "PUBLISHED",
  approvalMode: "MANUAL",
  allowsSubstitutes: false,
  maxSubstitutes: null,
  substituteCount: 0,
  organizerId: "u1",
  organizerName: "Jana Nováková",
  cancellationReason: null,
  cancellationNote: null,
  group: null,
  visibility: "PUBLIC",
  stats: {
    included: 4,
    total: 5,
    medianAge: 36,
    medianAgeIncluded: 4,
    gender: { male: 3, female: 1, unknown: 1 },
  },
  statsMinParticipants: 3,
  statsAccess: "VISIBLE",
  hiddenReason: null,
  rating: { count: null, average: null },
  location: null,
  ...overrides,
})

const renderDetail = (overrides: Partial<EventDetailData> = {}, isOrganizerLinked = false) =>
  renderWithRouter(
    <EventDetail
      isOrganizerLinked={isOrganizerLinked}
      event={event(overrides)}
      activityLabel="Florbal"
      joinAction={<button type="button">Obsadit místo</button>}
      shareAction={<button type="button">Sdílet</button>}
      now={NOW}
    />,
  )

describe("EventDetail", () => {
  // Paid promotion must be visibly labelled for everyone (visibility matrix).
  it("says that the event is promoted, and only then", async () => {
    const { unmount } = await renderDetail({ isPromoted: true })
    expect(screen.getByText("Propagovaná akce")).toBeInTheDocument()
    unmount()

    await renderDetail()
    expect(screen.queryByText("Propagovaná akce")).not.toBeInTheDocument()
  })

  // Topping is paid promotion too, with the same label.
  it("says that a topped event is promoted", async () => {
    await renderDetail({ isTopped: true })
    expect(screen.getByText("Propagovaná akce")).toBeInTheDocument()
  })

  // The main organizer is told by the band of care instead.
  it("leaves the badge out where the page shows the band of care", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ isPromoted: true, isTopped: true })}
        activityLabel="Florbal"
        joinAction={null}
        careBand={<section aria-label="Péče navíc" />}
        isPromotedBadgeShown={false}
        now={NOW}
      />,
    )
    expect(screen.queryByText("Propagovaná akce")).not.toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Péče navíc" })).toBeInTheDocument()
  })

  // The page decides who may report; the detail only places it.
  it("shows the report action when the page hands one in", async () => {
    await renderWithRouter(
      <EventDetail
        event={event()}
        activityLabel="Florbal"
        joinAction={null}
        reportAction={<button type="button">Nahlásit akci</button>}
        now={NOW}
      />,
    )

    expect(screen.getByRole("button", { name: "Nahlásit akci" })).toBeInTheDocument()
  })

  // The page decides when "Zajímá mě" is offered; the detail places it
  // beside the title, also on an event that is over (to take it off the list).
  it.each<Partial<EventDetailData>>([{}, { status: "FINISHED" }])(
    "shows the Zajímá mě action the page hands in (%j)",
    async (overrides) => {
      await renderWithRouter(
        <EventDetail
          event={event(overrides)}
          activityLabel="Florbal"
          joinAction={null}
          interestAction={<button type="button">Zajímá mě</button>}
          now={NOW}
        />,
      )

      expect(screen.getByRole("button", { name: "Zajímá mě" })).toBeInTheDocument()
    },
  )

  it("links to the safety advice, but not on an event an administrator hid", async () => {
    const name = "Zásady bezpečného setkání"
    const shown = await renderDetail()

    expect(await screen.findByRole("link", { name })).toHaveAttribute("href", "/safety")
    shown.unmount()

    await renderDetail({ hiddenReason: "Porušuje pravidla" })

    await screen.findByRole("heading", { level: 1 })
    expect(screen.queryByRole("link", { name })).not.toBeInTheDocument()
  })

  it("offers no Zajímá mě on an event an administrator hid", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ hiddenReason: "Nabízí placené služby." })}
        activityLabel="Florbal"
        joinAction={null}
        interestAction={<button type="button">Zajímá mě</button>}
        now={NOW}
      />,
    )

    expect(screen.queryByRole("button", { name: "Zajímá mě" })).not.toBeInTheDocument()
  })

  // The page decides when watching is offered; the detail puts it in
  // the seat panel of a full event, and never on one an administrator hid.
  it("puts the watching for a free seat into the seat panel", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ takenCount: 10, maxParticipants: 10 })}
        activityLabel="Florbal"
        joinAction={null}
        freeSpotWatch={<button type="button">Hlídat volné místo</button>}
        now={NOW}
      />,
    )

    expect(
      within(screen.getByRole("complementary", { name: "Soupiska" })).getByRole("button", {
        name: "Hlídat volné místo",
      }),
    ).toBeInTheDocument()
  })

  it("offers no watching on an event an administrator hid", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ takenCount: 10, maxParticipants: 10, hiddenReason: "Spam." })}
        activityLabel="Florbal"
        joinAction={null}
        freeSpotWatch={<button type="button">Hlídat volné místo</button>}
        now={NOW}
      />,
    )

    expect(screen.queryByRole("button", { name: "Hlídat volné místo" })).not.toBeInTheDocument()
  })

  // The page asks the server whether the organizer may be rated; the
  // detail only places what it hands in, under the event's state.
  it("shows the way to rate the organizer when the page hands one in", async () => {
    await renderWithRouter(
      <EventDetail
        event={event()}
        activityLabel="Florbal"
        joinAction={null}
        ratingPrompt={<a href="/events/e1/ratings">Ohodnotit organizátora</a>}
        now={NOW}
      />,
    )

    expect(screen.getByRole("link", { name: "Ohodnotit organizátora" })).toBeInTheDocument()
  })

  it("links the organizer to their profile", async () => {
    await renderDetail({ organizerId: "org-1", organizerName: "Jana" }, true)

    expect(screen.getByRole("link", { name: "Jana" }).getAttribute("href")).toBe("/profile/org-1")
  })

  describe("friends on the event", () => {
    const friend = (id: string, name: string) => ({ id, name, image: null })

    it("names the friends who go, each a link to the profile", async () => {
      await renderDetail({ friends: [friend("f1", "Libor"), friend("f2", "Eva")] })

      expect(screen.getByText(/Jdou vaši přátelé/)).toHaveTextContent(
        "Jdou vaši přátelé Libor a Eva",
      )
      expect(screen.getByRole("link", { name: "Libor" })).toHaveAttribute("href", "/profile/f1")
    })

    it("says who was there once the event is over", async () => {
      await renderDetail({
        startAt: new Date(2026, 9, 20, 19, 0),
        endAt: new Date(2026, 9, 20, 20, 30),
        status: "FINISHED",
        friends: [friend("f1", "Libor")],
      })

      expect(screen.getByText(/zúčastnil/)).toHaveTextContent(
        "Akce se z vašich přátel zúčastnil(a) Libor",
      )
    })

    it("names nobody without friends there, or for a visitor", async () => {
      await renderDetail({ friends: [] })
      expect(screen.queryByText(/vaši přátelé|vašich přátel/)).toBeNull()
    })
  })

  it("names the organizer without a link for a visitor", async () => {
    await renderDetail({ organizerId: "org-1", organizerName: "Jana" })

    expect(screen.queryByRole("link", { name: "Jana" })).toBeNull()
    expect(screen.getByText("Pořádá", { exact: false })).toHaveTextContent("Pořádá Jana")
  })

  it("shows what a visitor needs to decide", async () => {
    await renderDetail()

    expect(screen.getByRole("heading", { level: 1, name: "Čtvrteční florbal" })).toBeInTheDocument()
    expect(screen.getByText("Florbal")).toBeInTheDocument()
    expect(screen.getByText("Přátelský zápas v tělocvičně.")).toBeInTheDocument()
    expect(screen.getByText("Dnes")).toBeInTheDocument()
    expect(screen.getByText("19:00")).toBeInTheDocument()
    expect(screen.getByText("do 20:30")).toBeInTheDocument()
    expect(screen.getByText("ZŠ Kobylisy, Praha 8")).toBeInTheDocument()
    expect(screen.getByText("Pokročilí")).toBeInTheDocument()
    expect(screen.getByText("Pořádá", { exact: false })).toHaveTextContent("Pořádá Jana Nováková")
    expect(screen.getByText("Hokejka a sálová obuv")).toBeInTheDocument()
    expect(screen.getByText(/80\s*Kč/)).toBeInTheDocument()
    expect(screen.getByText("5 volných míst")).toBeInTheDocument()
    expect(screen.getByText("Ještě 3 a jde se na to")).toBeInTheDocument()
    expect(screen.getByText("5 z 10 míst")).toBeInTheDocument()
  })

  it("stops counting to the minimum once it is reached", async () => {
    await renderDetail({ takenCount: 8 })

    expect(screen.getByText("Poslední 2 místa")).toBeInTheDocument()
    expect(screen.queryByText(/jde se na to/)).not.toBeInTheDocument()
  })

  it("marks a full event in grey, at the title and by the roster", async () => {
    await renderDetail({ takenCount: 10 })

    const [badge, pill] = screen.getAllByText("Plno")
    expect(badge).toHaveAttribute("data-variant", "secondary")
    expect(pill).toHaveClass("text-muted-foreground")
    expect(screen.queryByText("Naplněno")).not.toBeInTheDocument()
  })

  it("says a group-only event is for the group's members", async () => {
    await renderDetail({ visibility: "GROUP_ONLY" })

    expect(screen.getByText("Jen pro členy skupiny")).toBeVisible()
  })

  it("labels a private event and places its invite link", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ visibility: "PRIVATE" })}
        activityLabel="Florbal"
        joinAction={null}
        inviteLink={<button type="button">Kopírovat odkaz</button>}
        now={NOW}
      />,
    )

    expect(screen.getByText("Soukromá")).toBeVisible()
    expect(screen.getByRole("button", { name: "Kopírovat odkaz" })).toBeVisible()
  })

  it("does not label a public event", async () => {
    await renderDetail()

    expect(screen.queryByText("Soukromá")).not.toBeInTheDocument()

    expect(screen.queryByText("Jen pro členy skupiny")).not.toBeInTheDocument()
  })

  it("keeps the decimals and the note of the contribution", async () => {
    await renderDetail({ contributionAmount: 80.5, contributionNote: "platí se na místě" })

    expect(screen.getByText(/80,5\s*Kč · platí se na místě/)).toBeInTheDocument()
  })

  it("names the end date of an event that ends on another day", async () => {
    await renderDetail({ endAt: new Date(2026, 9, 24, 20, 30) })

    expect(screen.getByText(/do .*24.*20:30/)).toBeInTheDocument()
  })

  it.each([
    ["an open event", {}, true],
    ["a full event", { takenCount: 10 }, false],
    ["a cancelled event", { status: "CANCELLED" as const }, false],
    ["a finished event", { status: "FINISHED" as const }, false],
    ["an event that already started", { startAt: new Date(2026, 9, 22, 7, 0) }, false],
  ])("handles sharing of %s", async (_, overrides, isShown) => {
    await renderDetail(overrides)

    expect(screen.queryByRole("button", { name: "Sdílet" }) !== null).toBe(isShown)
  })

  it("tells a visitor when the exact address and the contacts appear", async () => {
    await renderDetail({ isAddressPublic: false, placeName: null })

    expect(
      screen.getByText("Přesnou adresu a kontakt na organizátora uvidíš po potvrzení účasti."),
    ).toBeInTheDocument()
    expect(screen.getByText("Přesná adresa po schválení")).toBeInTheDocument()
  })

  // An address the organizer made public is for everyone.
  it("shows a public address to a visitor and promises only the contacts", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ isAddressPublic: true })}
        activityLabel="Florbal"
        joinAction={null}
        publicPlace={<p>Chabařovická 4</p>}
        now={NOW}
      />,
    )

    expect(screen.getByText("Chabařovická 4")).toBeInTheDocument()
    expect(
      screen.getByText(
        "Kontakt na organizátora a odkaz na chat, pokud je vyplnil, uvidíš po potvrzení účasti.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText("Přesná adresa po schválení")).not.toBeInTheDocument()
  })

  it("shows the place and contacts of a participant instead of the hint", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ isAddressPublic: false })}
        activityLabel="Florbal"
        joinAction={null}
        participantInfo={<p>Kde se sejdeme</p>}
        now={NOW}
      />,
    )

    expect(screen.getByText("Kde se sejdeme")).toBeInTheDocument()
    expect(screen.queryByText(/uvidíš po potvrzení účasti/)).not.toBeInTheDocument()
    expect(screen.queryByText("Přesná adresa po schválení")).not.toBeInTheDocument()
  })

  it("does not promise the contacts of an event that is over", async () => {
    await renderDetail({ status: "FINISHED" })

    expect(screen.queryByText(/uvidíš po potvrzení účasti/)).not.toBeInTheDocument()
  })

  it("offers the seat while the event is open", async () => {
    await renderDetail()

    expect(screen.getByRole("button", { name: "Obsadit místo" })).toBeInTheDocument()
    expect(screen.getByText("Organizátor žádost schvaluje ručně.")).toBeInTheDocument()
  })

  it("shows the mix of participants adding up to the taken seats", async () => {
    await renderDetail({
      takenCount: 7,
      stats: {
        included: 5,
        total: 7,
        medianAge: 36,
        medianAgeIncluded: 5,
        gender: { male: 5, female: 0, unknown: 2 },
      },
    })

    const figure = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(figure("Medián věku")).toBe("36")
    expect(figure("Muži")).toBe("5")
    expect(figure("Ženy")).toBe("0")
    expect(figure("Neuvedeno")).toBe("2")
    expect(screen.getByText("Věk a pohlaví známe u 5 z 7 lidí na akci.")).toBeInTheDocument()
  })

  // ADR-0055: the numbers are not sent without premium, so none may show up,
  // not even the made-up ones for a screen reader.
  it("shows how many people go and the locked rows without premium", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ takenCount: 7, stats: null, statsAccess: "LOCKED" })}
        activityLabel="Florbal"
        joinAction={null}
        unlockCompositionAction={<button type="button">Zobrazit s Premium</button>}
        now={NOW}
      />,
    )

    const section = screen.getByRole("region", { name: "Kdo jde" })
    expect(within(section).getByText("7 lidí už má místo")).toBeInTheDocument()
    expect(within(section).getAllByText("(ukáže Premium)")).toHaveLength(2)
    expect(within(section).getByText("5 : 4")).toHaveAttribute("aria-hidden", "true")
    expect(within(section).getByRole("button", { name: "Zobrazit s Premium" })).toBeInTheDocument()
    expect(screen.queryByText("Složení účastníků")).not.toBeInTheDocument()
  })

  it.each([
    ["to someone who sees the names", { statsAccess: "NOT_OFFERED" as const }],
    [
      "once the event is over",
      {
        statsAccess: "LOCKED" as const,
        status: "FINISHED" as const,
        startAt: new Date(NOW.getTime() - 4 * 3_600_000),
        endAt: new Date(NOW.getTime() - 2 * 3_600_000),
      },
    ],
  ])("shows neither the mix nor its offer %s", async (_name, overrides) => {
    await renderDetail({ stats: null, ...overrides })

    expect(screen.queryByText("Složení účastníků")).not.toBeInTheDocument()
    expect(screen.queryByText("Kdo jde")).not.toBeInTheDocument()
  })

  // ADR-0057: only a member gets the numbers, so the heading says whom to thank.
  it("tags the composition as premium and introduces it once there are numbers", async () => {
    const props = {
      activityLabel: "Florbal",
      joinAction: null,
      compositionIntro: <p>Představení složení</p>,
      now: NOW,
    }
    const { unmount } = await renderWithRouter(
      <EventDetail
        event={event({})}
        {...props}
      />,
    )
    expect(screen.getByText("Premium")).toBeInTheDocument()
    expect(screen.getByText("Představení složení")).toBeInTheDocument()
    unmount()

    await renderWithRouter(
      <EventDetail
        event={event({ stats: null })}
        {...props}
      />,
    )
    expect(screen.queryByText("Představení složení")).not.toBeInTheDocument()
  })

  // ADR-0039: with three app participants the median is theirs alone.
  it("says when the median leaves the people outside the app out", async () => {
    await renderDetail({
      takenCount: 6,
      stats: {
        included: 6,
        total: 6,
        medianAge: 40,
        medianAgeIncluded: 3,
        gender: { male: 3, female: 3, unknown: 0 },
      },
    })

    expect(
      screen.getByText("Medián věku je jen ze 3 účastníků z aplikace, bez lidí mimo aplikaci."),
    ).toBeInTheDocument()
  })

  it("leaves out the unknown figure when everyone is counted", async () => {
    await renderDetail({
      stats: {
        included: 5,
        total: 5,
        medianAge: 36,
        medianAgeIncluded: 5,
        gender: { male: 3, female: 2, unknown: 0 },
      },
    })

    expect(screen.queryByText("Neuvedeno")).not.toBeInTheDocument()
    expect(screen.queryByText(/Věk a pohlaví známe/)).not.toBeInTheDocument()
  })

  // Three seats taken, but not all with a known age and gender: the seats are
  // not what the threshold counts, so the text says what is (ADR-0039).
  it.each([
    [1, "aspoň 1 člověk se známým věkem a pohlavím"],
    [3, "aspoň 3 lidé se známým věkem a pohlavím"],
    [5, "aspoň 5 lidí se známým věkem a pohlavím"],
  ])("explains who the mix waits for when %i are needed", async (statsMinParticipants, needed) => {
    await renderDetail({ stats: null, takenCount: 3, statsMinParticipants })

    expect(screen.getByText("3 z 10 míst")).toBeInTheDocument()
    expect(
      screen.getByText(
        (text) =>
          text.includes(needed) &&
          text.includes("Účastníky z aplikace počítáme") &&
          text.includes("jak je popsal organizátor"),
      ),
    ).toBeInTheDocument()
  })

  it.each([
    ["a full event", { takenCount: 10 }, "Plno", "Akce je plná, o účast se nedá žádat."],
    [
      "a cancelled event",
      { status: "CANCELLED" as const },
      "Zrušeno",
      "Akce byla zrušena, o účast už se nedá žádat.",
    ],
    [
      "a finished event",
      { status: "FINISHED" as const },
      "Proběhlo",
      "Akce už proběhla, o účast se nedá žádat.",
    ],
    [
      "an event that was not held",
      { status: "NOT_HELD" as const },
      "Neuskutečnilo se",
      "Akce se neuskutečnila, o účast se nedá žádat.",
    ],
    [
      "an event that has started",
      { startAt: new Date(2026, 9, 22, 7, 30) },
      "Probíhá",
      "Akce už začala, o účast se nedá žádat.",
    ],
    [
      "an event that ended but was not closed yet",
      { endAt: new Date(2026, 9, 21, 20, 0) },
      "Proběhlo",
      "Akce už proběhla, o účast se nedá žádat.",
    ],
  ])("does not let anyone ask to join %s", async (_name, overrides, badge, text) => {
    await renderDetail(overrides)

    expect(screen.getAllByText(badge)[0]).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByText(/volných míst/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obsadit místo" })).not.toBeInTheDocument()
  })

  // ADR-0051: a full event that takes substitutes offers the line instead.
  it("offers to become a substitute on a full event", async () => {
    await renderDetail({
      takenCount: 10,
      approvalMode: "AUTOMATIC",
      allowsSubstitutes: true,
      maxSubstitutes: 3,
      substituteCount: 2,
    })

    expect(screen.getByText("10 z 10 míst · 2 náhradníci")).toBeInTheDocument()
    expect(screen.getByText(/^Akce je plná\. Přihlas se jako náhradník/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Obsadit místo" })).toBeInTheDocument()
  })

  // The sentence stands right by the button of the substitutes.
  it("does not say that joining a full event is over while it takes substitutes", async () => {
    const full = { takenCount: 10, allowsSubstitutes: true, maxSubstitutes: 2 }
    const text = "Akce je plná, přihlásit se dá už jen jako náhradník."
    const { unmount } = await renderDetail({ ...full, substituteCount: 1 })
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByText(/o účast se nedá žádat/)).not.toBeInTheDocument()
    unmount()

    await renderDetail({ ...full, substituteCount: 2 })
    expect(screen.queryByText(text)).not.toBeInTheDocument()
    expect(screen.getByText("Akce je plná, o účast se nedá žádat.")).toBeInTheDocument()
  })

  it("offers no line of substitutes once it is as long as allowed", async () => {
    await renderDetail({
      takenCount: 10,
      allowsSubstitutes: true,
      maxSubstitutes: 2,
      substituteCount: 2,
    })

    expect(screen.queryByText(/náhradník\. Uvolněné|Požádej o účast: když/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obsadit místo" })).not.toBeInTheDocument()
  })

  it("shows the person's own request instead of the seat, even on a full event", async () => {
    await renderWithRouter(
      <EventDetail
        event={event({ takenCount: 10 })}
        activityLabel="Florbal"
        joinAction={<button type="button">Obsadit místo</button>}
        ownRequest={<p>Moje žádost čeká</p>}
        now={NOW}
      />,
    )

    expect(screen.getByText("Moje žádost čeká")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obsadit místo" })).not.toBeInTheDocument()
  })

  it("does not promise a hidden address for a public venue", async () => {
    await renderDetail({ equipment: null, contributionAmount: null })

    expect(screen.queryByText("Přesná adresa po schválení")).not.toBeInTheDocument()
    expect(screen.queryByText("Odkaz po schválení")).not.toBeInTheDocument()
  })

  it("promises the link, not an address, for an online event", async () => {
    await renderDetail({ venueType: "ONLINE", placeName: null, district: null, city: null })

    expect(screen.getByText("Odkaz po schválení")).toBeInTheDocument()
    expect(screen.queryByText("Přesná adresa po schválení")).not.toBeInTheDocument()
  })

  it("gives the reason and the note of a cancelled event", async () => {
    await renderDetail({
      status: "CANCELLED",
      cancellationReason: "Nepříznivé počasí",
      cancellationNote: "Hrajeme příští týden",
    })

    expect(screen.getByText("Důvod: Nepříznivé počasí · Hrajeme příští týden")).toBeInTheDocument()
  })

  // Only the organizers ever get a hidden event, with the reason.
  it("tells the organizer an administrator hid the event, and offers no seat", async () => {
    await renderDetail({ hiddenReason: "Nabízí placené služby." })

    expect(screen.getByText("Skrytá správcem")).toBeInTheDocument()
    expect(
      screen.getByText(
        "Správce akci skryl, takže ji kromě organizátorů nikdo nevidí. Důvod: Nabízí placené služby.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obsadit místo" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sdílet" })).not.toBeInTheDocument()
    expect(
      screen.getByText("Dokud je akce skrytá, nikdo nový se nepřihlásí a žádosti počkají."),
    ).toBeInTheDocument()
  })

  it("shows what the page gives the organizer", async () => {
    await renderWithRouter(
      <EventDetail
        event={event()}
        activityLabel="Florbal"
        joinAction={null}
        organizerActions={<button type="button">Upravit akci</button>}
        now={NOW}
      />,
    )

    expect(screen.getByRole("button", { name: "Upravit akci" })).toBeInTheDocument()
  })

  // From three revealed ratings on; an event without them says nothing.
  it("shows the event's rating only once others may see it", async () => {
    await renderDetail({ rating: { count: 6, average: 4.25 } })
    expect(screen.getByRole("heading", { name: "Hodnocení akce" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Hodnocení 4,3 z 5, 6 hodnocení" })).toBeInTheDocument()
  })

  it("shows no rating section below three ratings", async () => {
    await renderDetail()
    expect(screen.queryByRole("heading", { name: "Hodnocení akce" })).not.toBeInTheDocument()
  })

  describe("the ad for gear", () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const renderWithAd = () =>
      renderWithRouter(
        <EventDetail
          event={event()}
          activityLabel="Florbal"
          joinAction={null}
          gearAd={<p>Reklama</p>}
          now={NOW}
        />,
      )
    // Is the ad before the description, i.e. in the column with the roster?
    const isBeforeDescription = () =>
      Boolean(
        screen
          .getByText("Reklama")
          .compareDocumentPosition(screen.getByText("Přátelský zápas v tělocvičně.")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      )

    it("sits once in the roster's column on a wide screen", async () => {
      await renderWithAd()
      expect(isBeforeDescription()).toBe(true)
    })

    it("sits once under the practical facts on a phone", async () => {
      const wide = window.matchMedia("(min-width: 64rem)")
      vi.spyOn(window, "matchMedia").mockReturnValue({ ...wide, matches: false })
      await renderWithAd()
      expect(isBeforeDescription()).toBe(false)
    })
  })
})
