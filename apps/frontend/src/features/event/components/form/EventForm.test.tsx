import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import type { Event } from "@/features/event/api/eventSchemas"
import { EventForm } from "@/features/event/components/form/EventForm"
import type { PrivateEventOfferSlot } from "@/features/event/components/form/EventVisibilityField"
import type { Step } from "@/features/event/lib/eventFormSteps"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

// The address suggestions need a map token; the tests give one and answer the geocoder themselves.
vi.mock("@/config/env", () => ({
  env: {
    VITE_API_URL: "http://api.test/api",
    VITE_BETTER_AUTH_URL: "http://api.test",
    VITE_MAPBOX_TOKEN: "test-token",
  },
}))

// The map needs WebGL; a stand-in with a button that moves the pin is enough here.
vi.mock("@/features/event/components/form/EventLocationPicker", () => ({
  EventLocationPicker: ({
    position,
    center,
    onChange,
  }: {
    position: { latitude: number; longitude: number } | null
    center: { latitude: number; longitude: number }
    onChange: (position: { latitude: number; longitude: number }) => void
  }) => (
    <button
      type="button"
      onClick={() => onChange({ latitude: 50.5, longitude: 14.5 })}
    >
      {position
        ? `Pin ${position.latitude} ${position.longitude}`
        : `Map ${center.latitude} ${center.longitude}`}
    </button>
  ),
}))

const urlOf = (input: RequestInfo | URL) =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url

const GEOCODER_ANSWER = {
  features: [
    {
      properties: {
        name: "Chabařovická 4",
        full_address: "Chabařovická 4, 182 00 Praha, Česko",
        context: {
          address: { name: "Chabařovická 4" },
          postcode: { name: "182 00" },
          place: { name: "Praha" },
          country: { name: "Česko" },
        },
        coordinates: { latitude: 50.1297, longitude: 14.4421 },
      },
    },
  ],
}

const ACTIVITIES: ActivityOption[] = [
  {
    id: "a-volejbal",
    label: "Volejbal",
    icon: "volejbal",
    defaultMinParticipants: 6,
    defaultMaxParticipants: 12,
  },
  {
    id: "a-florbal",
    label: "Florbal",
    icon: "florbal",
    defaultMinParticipants: 8,
    defaultMaxParticipants: 12,
  },
]

// jsdom has no matchMedia; the form picks its layout for a phone or a computer by it.
const onResize = new Set<() => void>()
const setViewport = (isDesktop: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: isDesktop,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: (_type: string, listener: () => void) => onResize.add(listener),
    removeEventListener: (_type: string, listener: () => void) => onResize.delete(listener),
    dispatchEvent: vi.fn(),
  }))
}
/** The window changes its width while the form is open. */
const resizeTo = (isDesktop: boolean) => {
  setViewport(isDesktop)
  act(() => onResize.forEach((listener) => listener()))
}

beforeEach(() => {
  setViewport(false)
  window.scrollTo = vi.fn()
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json(GEOCODER_ANSWER))),
  )
})

afterEach(() => vi.unstubAllGlobals())

const renderForm = async (props: Partial<Parameters<typeof EventForm>[0]> = {}) => {
  const onSubmit = vi.fn()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventForm
        activities={ACTIVITIES}
        isActivitiesLoading={false}
        isActivitiesError={false}
        onRetryActivities={vi.fn()}
        isSubmitting={false}
        onSubmit={onSubmit}
        {...props}
      />
    </QueryClientProvider>,
  )
  return { onSubmit, user: userEvent.setup() }
}

// Native date and time inputs take their value as a whole, not keystroke by keystroke.
const setValue = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

const fillNameStep = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("combobox", { name: "Aktivita" }))
  await user.click(await screen.findByRole("option", { name: "Florbal" }))
  await user.type(screen.getByLabelText("Název"), "  Čtvrteční florbal ")
}

/** Through the name to the filled step of the day and time. */
const fillNameAndWhen = async (
  user: ReturnType<typeof userEvent.setup>,
  { startDate = "2030-01-15" } = {},
) => {
  await fillNameStep(user)
  await continueToNextStep(user)
  await screen.findByLabelText("Datum")
  setValue("Datum", startDate)
  setValue("Čas od", "19:00")
}

const fillPlaceStep = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(await screen.findByLabelText("Ulice a číslo"), "Chabařovická 4")
  await user.type(screen.getByLabelText("Město"), "Praha 8")
  await user.type(screen.getByLabelText("PSČ"), "182 00")
}

const continueToNextStep = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Pokračovat" }))

/** Through the name and the time to the filled step of the place. */
const fillUpToPlace = async (user: ReturnType<typeof userEvent.setup>) => {
  await fillNameAndWhen(user)
  await continueToNextStep(user)
  await fillPlaceStep(user)
}

/** Goes on from a filled step to the one of that name. */
const continueTo = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const shown = () => screen.getByText(/^Krok \d z/).textContent
  while (!shown().endsWith(name)) {
    const before = shown()
    await continueToNextStep(user)
    await waitFor(() => expect(shown()).not.toBe(before))
  }
}

/** An empty form opened on the step. */
const openedOn = (step: Step) => ({ restoredDraft: { values: {}, isPrivate: false, step } })

const counterButton = (label: string, direction: "více" | "méně") =>
  screen.getByRole("button", { name: `${label}: ${direction}` })

const counterValue = (label: string) => screen.getByRole("textbox", { name: label })

describe("EventForm on a phone", () => {
  it("tells which required fields of the first step are missing", async () => {
    const { onSubmit, user } = await renderForm()

    await continueToNextStep(user)

    expect(await screen.findByText("Zadejte název akce")).toBeInTheDocument()
    expect(screen.getByText("Vyberte aktivitu", { selector: "p" })).toBeInTheDocument()
    expect(screen.getByText("Krok 1 z 5 · Aktivita a název")).toBeInTheDocument()
    expect(screen.queryByLabelText("Datum")).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("asks for the day and time on a step of their own", async () => {
    const { user } = await renderForm()
    await fillNameStep(user)
    await continueToNextStep(user)
    expect(await screen.findByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()

    await continueToNextStep(user)

    expect(await screen.findByText("Zadejte datum")).toBeInTheDocument()
    expect(screen.getByText("Zadejte čas")).toBeInTheDocument()
    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
  })

  it("asks for the place on a step of its own", async () => {
    const { user } = await renderForm()
    await fillNameAndWhen(user)
    await continueToNextStep(user)
    expect(await screen.findByText("Krok 3 z 5 · Místo")).toBeInTheDocument()

    await continueToNextStep(user)

    expect(await screen.findByText("Zadejte ulici a číslo")).toBeInTheDocument()
    expect(screen.getByText("Zadejte město")).toBeInTheDocument()
    expect(screen.getByText("Zadejte PSČ")).toBeInTheDocument()
    expect(screen.getByText("Krok 3 z 5 · Místo")).toBeInTheDocument()
  })

  it("prefills the country", async () => {
    await renderForm(openedOn("place"))

    expect(screen.getByLabelText("Země")).toHaveValue("Česko")
  })

  it("refuses a start in the past", async () => {
    const { user } = await renderForm()

    await fillNameAndWhen(user, { startDate: "2020-01-01" })
    await continueToNextStep(user)

    expect(await screen.findByText("Začátek musí být v budoucnu")).toBeInTheDocument()
    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
  })

  it("preselects a duration of 2 hours and asks for no end date", async () => {
    await renderForm(openedOn("when"))

    expect(screen.getByRole("radio", { name: "2 h" })).toBeChecked()
    expect(screen.queryByLabelText("Datum konce")).not.toBeInTheDocument()
  })

  it("accepts a custom duration and refuses a too short one", async () => {
    const { user } = await renderForm()

    await fillNameAndWhen(user)
    await user.click(screen.getByRole("radio", { name: "Upřesnit" }))
    setValue("Minuty", "5")
    await continueToNextStep(user)

    expect(await screen.findByText("Akce musí trvat alespoň 15 minut")).toBeInTheDocument()
    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
  })

  it("starts the counts from the usual size of the chosen activity", async () => {
    const { user } = await renderForm()

    await fillUpToPlace(user)
    await continueToNextStep(user)

    expect(await screen.findByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
    expect(counterValue("Minimální počet účastníků")).toHaveValue("8")
    expect(counterValue("Maximální počet účastníků")).toHaveValue("12")
    expect(screen.getByText("Chybí 8 do minima")).toBeInTheDocument()
  })

  // Without premium and without an offer to make, it is not mentioned.
  it("offers a private event only with premium", async () => {
    const { user } = await renderForm()
    await fillUpToPlace(user)
    await continueToNextStep(user)

    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    expect(screen.queryByText("Kdo akci uvidí")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /funkce Premium/ })).not.toBeInTheDocument()
  })

  // Without premium the same button opens the offer of premium, which
  // gets the typed event to keep while the organizer pays.
  it("offers premium in place of a private event, keeping the typed event", async () => {
    const offer = vi.fn<PrivateEventOfferSlot>(({ isOpen, getDraft }) =>
      isOpen ? <p>Nabídka: {(getDraft() as { title: string }).title}</p> : null,
    )
    const { user } = await renderForm({ privateEventOffer: offer })
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    expect(screen.getByText("Veřejná")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Udělat akci soukromou (funkce Premium)" }))

    expect(await screen.findByText("Nabídka: Čtvrteční florbal")).toBeInTheDocument()
    // The private sheet itself stays closed: there is nothing to choose yet.
    expect(
      screen.queryByRole("button", { name: "Vytvořit jako soukromou" }),
    ).not.toBeInTheDocument()
  })

  // Back from paying, the event is as it was typed, and private.
  it("comes back from paying with the typed event, made private", async () => {
    await renderForm({
      canBePrivate: true,
      restoredDraft: {
        values: { title: "Čtvrteční florbal", minParticipants: 6 },
        isPrivate: true,
        step: "who",
      },
    })

    // On the step where the event was made private, as it was left.
    expect(await screen.findByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
    expect(counterValue("Minimální počet účastníků")).toHaveValue("6")
    expect(screen.getByText("Soukromá")).toBeVisible()
    expect(screen.getByRole("radio", { name: "Automaticky" })).toBeChecked()
  })

  // ADR-0055: refused at publishing, on the last step; that is where the
  // organizer comes back to, with the event still public.
  it("comes back to publishing after paying for one event more", async () => {
    await renderForm({
      canBePrivate: true,
      restoredDraft: {
        values: { title: "Čtvrteční florbal", description: "Rekreační hra." },
        isPrivate: false,
        step: "details",
      },
    })

    expect(await screen.findByText(/Krok 5 z 5/)).toBeInTheDocument()
    expect(screen.getByDisplayValue("Rekreační hra.")).toBeInTheDocument()
  })

  it("hands the typed event to the offer at the limit", async () => {
    const { user } = await renderForm({
      limitOffer: ({ getDraft }) => (
        <button
          type="button"
          onClick={(event) => {
            event.currentTarget.textContent = (getDraft() as { title: string }).title
          }}
        >
          Nabídka
        </button>
      ),
    })
    await fillUpToPlace(user)

    await user.click(screen.getByRole("button", { name: "Nabídka" }))

    expect(screen.getByRole("button", { name: "Čtvrteční florbal" })).toBeInTheDocument()
  })

  it("publishes a private event, with automatic approval preselected", async () => {
    const { onSubmit, user } = await renderForm({ canBePrivate: true })
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    expect(screen.getByText("Veřejná")).toBeVisible()
    expect(screen.getByRole("radio", { name: "Ručně" })).toBeChecked()

    await user.click(screen.getByRole("button", { name: "Udělat akci soukromou (funkce Premium)" }))
    // Opening the sheet changes nothing yet.
    expect(await screen.findByText("Jen pro zvané")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Vytvořit jako soukromou" }))

    expect(await screen.findByText(/jen ten, komu pošlete zvací odkaz/)).toBeVisible()
    expect(screen.getByRole("radio", { name: "Automaticky" })).toBeChecked()

    // Going back and forth follows the choice; the organizer may still change it.
    await user.click(screen.getByRole("button", { name: "Soukromá akce (funkce Premium)" }))
    await user.click(await screen.findByRole("button", { name: "Změnit na veřejnou" }))
    expect(await screen.findByRole("radio", { name: "Ručně" })).toBeChecked()
    await user.click(screen.getByRole("button", { name: "Udělat akci soukromou (funkce Premium)" }))
    await user.click(await screen.findByRole("button", { name: "Vytvořit jako soukromou" }))
    expect(await screen.findByRole("radio", { name: "Automaticky" })).toBeChecked()
    await user.click(screen.getByRole("radio", { name: "Ručně" }))
    await continueToNextStep(user)
    await user.type(await screen.findByLabelText("Popis akce"), "Jen pro naši partu.")
    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ visibility: "PRIVATE", approvalMode: "MANUAL" }),
      ),
    )
  })

  it("takes a typed count without clicking a hundred times", async () => {
    const { user } = await renderForm()
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")

    await user.clear(counterValue("Maximální počet účastníků"))
    await user.type(counterValue("Maximální počet účastníků"), "100")
    await user.clear(counterValue("Počet míst obsazených mimo aplikaci"))
    await user.type(counterValue("Počet míst obsazených mimo aplikaci"), "40")

    expect(screen.getByText("Minimum splněno")).toBeInTheDocument()
    await continueToNextStep(user)
    expect(await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")).toBeInTheDocument()
  })

  it("keeps the counts consistent with each other", async () => {
    const { user } = await renderForm()
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")

    for (let i = 0; i < 5; i += 1) {
      await user.click(counterButton("Počet míst obsazených mimo aplikaci", "více"))
    }
    for (let i = 0; i < 8; i += 1) {
      await user.click(counterButton("Maximální počet účastníků", "méně"))
    }
    expect(screen.getByText("Chybí 3 do minima")).toBeInTheDocument()
    await continueToNextStep(user)

    expect(await screen.findByText("Maximum musí být alespoň jako minimum")).toBeInTheDocument()
    expect(screen.getByText("Obsazených míst nemůže být víc než maximum")).toBeInTheDocument()
    expect(screen.getByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
  })

  it("arrives on the last step without a submit having happened", async () => {
    const { onSubmit, user } = await renderForm()
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    await continueToNextStep(user)

    await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")
    expect(screen.queryByText("Napište pár vět o akci")).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("goes back a step without losing what was typed", async () => {
    const { user } = await renderForm()
    await fillUpToPlace(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")

    await user.click(screen.getByRole("button", { name: "Zpět na předchozí krok" }))
    expect(screen.getByText("Krok 3 z 5 · Místo")).toBeInTheDocument()
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    await user.click(screen.getByRole("button", { name: "Zpět na předchozí krok" }))

    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
    expect(screen.getByLabelText("Datum")).toHaveValue("2030-01-15")
    await user.click(screen.getByRole("button", { name: "Zpět na předchozí krok" }))

    expect(screen.getByText("Krok 1 z 5 · Aktivita a název")).toBeInTheDocument()
    expect(screen.getByLabelText("Název")).toHaveValue("  Čtvrteční florbal ")
  })

  it("previews the event and publishes it with trimmed values", async () => {
    const { onSubmit, user } = await renderForm()
    await fillUpToPlace(user)
    // Who sees the exact address, hidden until approval unless chosen.
    expect(screen.getByRole("radio", { name: "Až schválení účastníci" })).toBeChecked()
    await user.click(screen.getByRole("radio", { name: "Všichni hned" }))
    expect(screen.getByText(/Ulici, název místa i bod na mapě uvidí každý/)).toBeInTheDocument()
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")

    for (let i = 0; i < 4; i += 1) {
      await user.click(counterButton("Počet míst obsazených mimo aplikaci", "více"))
    }
    await user.type(screen.getByLabelText("Příspěvek na místo v Kč (nepovinné)"), "80")
    await user.type(screen.getByLabelText("Poznámka k příspěvku (nepovinné)"), " na místě ")
    expect(screen.getByRole("radio", { name: "Ručně" })).toBeChecked()
    expect(
      screen.getByText("Každou žádost o účast schválíte, nebo zamítnete sami."),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Automaticky" }))
    expect(
      screen.getByText("Kdo se přihlásí, dostane volné místo hned, bez vašeho schválení."),
    ).toBeInTheDocument()
    await continueToNextStep(user)

    expect(await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")).toBeInTheDocument()
    await user.type(screen.getByLabelText("Popis akce"), "Rekreační hra.")
    await user.type(screen.getByLabelText("Vybavení (nepovinné)"), "   ")

    const preview = screen.getByRole("region", { name: "Takto uvidí akci ostatní" })
    expect(within(preview).getByText("Čtvrteční florbal")).toBeInTheDocument()
    expect(within(preview).getByText("Praha 8")).toBeInTheDocument()
    expect(within(preview).getByText("15. 1. 2030")).toBeInTheDocument()
    expect(within(preview).getByText("út 19:00")).toBeInTheDocument()
    expect(within(preview).getByText("8 volných míst")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      visibility: "PUBLIC",
      title: "Čtvrteční florbal",
      activityId: "a-florbal",
      description: "Rekreační hra.",
      equipment: undefined,
      venueType: "PLACE",
      isAddressPublic: true,
      approvalMode: "AUTOMATIC",
      startAt: new Date("2030-01-15T19:00:00").toISOString(),
      endAt: new Date("2030-01-15T21:00:00").toISOString(),
      location: {
        street: "Chabařovická 4",
        city: "Praha 8",
        postalCode: "182 00",
        country: "Česko",
        placeName: undefined,
        // Typed by hand, so its position is looked up when the event is sent.
        latitude: 50.1297,
        longitude: 14.4421,
      },
      minParticipants: 8,
      maxParticipants: 12,
      externalOccupiedSpots: 4,
      externalGroups: [],
      contributionAmount: 80,
      contributionNote: "na místě",
      imageUrl: null,
      allowsSubstitutes: true,
      maxSubstitutes: null,
    })
  })

  // ADR-0039: who the people outside the app are.
  describe("the groups outside the app", () => {
    const toWhoStep = async () => {
      const result = await renderForm()
      await fillUpToPlace(result.user)
      await continueToNextStep(result.user)
      await screen.findByText("Krok 4 z 5 · Kdo a kolik")
      return result
    }
    const setCount = async (
      user: ReturnType<typeof userEvent.setup>,
      label: string,
      value: number,
    ) => {
      await user.clear(counterValue(label))
      await user.type(counterValue(label), String(value))
      await user.tab()
    }
    const setOutside = (user: ReturnType<typeof userEvent.setup>, value: number) =>
      setCount(user, "Počet míst obsazených mimo aplikaci", value)
    const publish = async (user: ReturnType<typeof userEvent.setup>) => {
      await continueToNextStep(user)
      await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")
      await user.type(screen.getByLabelText("Popis akce"), "Rekreační hra.")
      await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))
    }

    it("offers them only once there are seats outside the app", async () => {
      const { user } = await toWhoStep()

      expect(screen.queryByRole("textbox", { name: "Muži" })).not.toBeInTheDocument()
      await setOutside(user, 5)
      expect(screen.getByRole("textbox", { name: "Muži" })).toBeInTheDocument()
      expect(screen.getByRole("textbox", { name: "Ženy" })).toBeInTheDocument()
    })

    it("publishes the men and women with one age", async () => {
      const { onSubmit, user } = await toWhoStep()
      await setOutside(user, 5)

      await setCount(user, "Muži", 3)
      await setCount(user, "Ženy", 2)
      await user.type(screen.getByLabelText("Věk party"), "25")
      expect(screen.getByText("Popsáno 5 z 5 míst mimo aplikaci")).toBeInTheDocument()
      await publish(user)

      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          externalOccupiedSpots: 5,
          externalGroups: [
            { count: 3, gender: "MALE", age: 25 },
            { count: 2, gender: "FEMALE", age: 25 },
          ],
        }),
      )
    })

    it("publishes with only some of the seats described", async () => {
      const { onSubmit, user } = await toWhoStep()
      await setOutside(user, 5)
      await setCount(user, "Ženy", 2)
      await user.type(screen.getByLabelText("Věk party"), "40")
      expect(screen.getByText("3 místa zůstanou neuvedená")).toBeInTheDocument()
      await publish(user)

      await vi.waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            externalOccupiedSpots: 5,
            externalGroups: [{ count: 2, gender: "FEMALE", age: 40 }],
          }),
        ),
      )
    })

    it("publishes without a composition, the age left empty", async () => {
      const { onSubmit, user } = await toWhoStep()
      await setOutside(user, 3)
      await publish(user)

      await vi.waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ externalOccupiedSpots: 3, externalGroups: [] }),
        ),
      )
    })

    it("does not go on with more people described than seats outside the app", async () => {
      const { onSubmit, user } = await toWhoStep()
      await setOutside(user, 4)
      await setCount(user, "Muži", 3)
      await setCount(user, "Ženy", 1)
      await user.type(screen.getByLabelText("Věk party"), "25")
      await setOutside(user, 2)

      expect(
        screen.getByText("Ve složení je víc lidí (4) než míst mimo aplikaci (2)."),
      ).toBeInTheDocument()
      await continueToNextStep(user)
      expect(screen.getByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it("asks for an adult age once someone is described", async () => {
      const { user } = await toWhoStep()
      await setOutside(user, 2)
      await setCount(user, "Muži", 1)
      await user.type(screen.getByLabelText("Věk party"), "15")
      await continueToNextStep(user)

      expect(await screen.findByText("Věk musí být od 18 do 99 let")).toBeInTheDocument()
      expect(screen.getByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
    })
  })

  it("shows the error and keeps the values when publishing fails", async () => {
    await renderForm({ errorMessage: "Akci se nepodařilo zveřejnit. Zkuste to prosím znovu." })

    expect(
      screen.getByText("Akci se nepodařilo zveřejnit. Zkuste to prosím znovu."),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Pokračovat" })).toBeEnabled()
  })
})

describe("EventForm address suggestions", () => {
  const pickSuggestedAddress = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole("combobox", { name: "Najít adresu" }))
    await user.type(screen.getByPlaceholderText("Ulice a číslo, město"), "Chabařo")
    await user.click(await screen.findByRole("option", { name: /Chabařovická 4, 182 00 Praha/ }))
  }

  it("fills the address fields from the picked suggestion", async () => {
    const { user } = await renderForm(openedOn("place"))

    await pickSuggestedAddress(user)

    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    expect(screen.getByLabelText("Město")).toHaveValue("Praha")
    expect(screen.getByLabelText("PSČ")).toHaveValue("182 00")
    expect(screen.getByLabelText("Země")).toHaveValue("Česko")
    expect(screen.getByText("Poloha adresy je uložená, akce se ukáže na mapě.")).toBeInTheDocument()
  })

  // What the geocoder answers where the pin is put down; the rest is its usual answer.
  const answerReverse = (answer: () => Response) =>
    vi
      .mocked(fetch)
      .mockImplementation((input) =>
        Promise.resolve(
          urlOf(input).includes("/reverse") ? answer() : Response.json(GEOCODER_ANSWER),
        ),
      )
  const CELETNA = {
    features: [
      {
        properties: {
          name: "Celetná 10",
          full_address: "Celetná 10, 110 00 Praha, Česko",
          context: {
            address: { name: "Celetná 10" },
            postcode: { name: "110 00" },
            place: { name: "Praha" },
            country: { name: "Česko" },
          },
          coordinates: { latitude: 50.087, longitude: 14.424 },
        },
      },
    ],
  }

  it("changes the address to the one found where the pin is dragged", async () => {
    answerReverse(() => Response.json(CELETNA))
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))

    expect(await screen.findByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Celetná 10"))
    expect(screen.getByLabelText("PSČ")).toHaveValue("110 00")
    expect(screen.getByRole("combobox", { name: "Najít adresu" })).toHaveTextContent(
      "Celetná 10, 110 00 Praha, Česko",
    )
    expect(screen.getByText("Poloha adresy je uložená, akce se ukáže na mapě.")).toBeInTheDocument()
  })

  it("sends the moved pin together with the address found there", async () => {
    answerReverse(() => Response.json(CELETNA))
    const { onSubmit, user } = await renderForm()
    await fillNameAndWhen(user)
    await continueToNextStep(user)
    await pickSuggestedAddress(user)
    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))
    await waitFor(() => expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Celetná 10"))
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    await continueToNextStep(user)
    await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")
    await user.type(screen.getByLabelText("Popis akce"), "Rekreační hra.")
    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        location: expect.objectContaining({
          street: "Celetná 10",
          city: "Praha",
          postalCode: "110 00",
          latitude: 50.5,
          longitude: 14.5,
        }) as unknown,
      }),
    )
  })

  it("keeps the address and says so when no address is found where the pin is put", async () => {
    answerReverse(() => Response.json({ features: [] }))
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))

    expect(await screen.findByText(/K tomuto místu jsme adresu nenašli/)).toBeInTheDocument()
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    expect(screen.getByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
  })

  it("keeps the street and the postcode when only a town is found, and the pin stays after they are edited", async () => {
    const town = {
      features: [
        {
          properties: {
            feature_type: "place",
            name: "Praha",
            full_address: "Praha, Česko",
            context: { place: { name: "Praha" }, country: { name: "Česko" } },
            coordinates: { latitude: 50.1, longitude: 14.45 },
          },
        },
      ],
    }
    vi.mocked(fetch).mockImplementation((input) => {
      const url = urlOf(input)
      if (!url.includes("/reverse")) return Promise.resolve(Response.json(GEOCODER_ANSWER))
      return Promise.resolve(Response.json(url.includes("types=address") ? { features: [] } : town))
    })
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))

    expect(await screen.findByText(/K tomuto místu jsme adresu nenašli/)).toBeInTheDocument()
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    expect(screen.getByLabelText("PSČ")).toHaveValue("182 00")
    await user.type(screen.getByLabelText("Ulice a číslo"), "a")
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4a")
    expect(screen.getByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
  })

  it("takes the town found at the pin when it is another one, and drops the street and postcode", async () => {
    const kolin = {
      features: [
        {
          properties: {
            feature_type: "place",
            name: "Kolín",
            full_address: "Kolín, Česko",
            context: { place: { name: "Kolín" }, country: { name: "Česko" } },
            coordinates: { latitude: 50.03, longitude: 15.2 },
          },
        },
      ],
    }
    vi.mocked(fetch).mockImplementation((input) => {
      const url = urlOf(input)
      if (!url.includes("/reverse")) return Promise.resolve(Response.json(GEOCODER_ANSWER))
      return Promise.resolve(
        Response.json(url.includes("types=address") ? { features: [] } : kolin),
      )
    })
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))

    await waitFor(() => expect(screen.getByLabelText("Město")).toHaveValue("Kolín"))
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("")
    expect(screen.getByLabelText("PSČ")).toHaveValue("")
    expect(screen.getByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
  })

  it("drops the pin put where no address is found once the town is changed", async () => {
    answerReverse(() => Response.json({ features: [] }))
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)
    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))
    expect(await screen.findByText(/K tomuto místu jsme adresu nenašli/)).toBeInTheDocument()

    await user.clear(screen.getByLabelText("Město"))
    await user.type(screen.getByLabelText("Město"), "Ostrava")

    expect(screen.queryByRole("button", { name: "Pin 50.5 14.5" })).not.toBeInTheDocument()
    expect(screen.queryByText(/K tomuto místu jsme adresu nenašli/)).not.toBeInTheDocument()
  })

  it("keeps the address as it is when the geocoder cannot be reached", async () => {
    vi.mocked(fetch).mockImplementation((input) =>
      urlOf(input).includes("/reverse")
        ? Promise.reject(new Error("offline"))
        : Promise.resolve(Response.json(GEOCODER_ANSWER)),
    )
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.click(screen.getByRole("button", { name: /^Pin 50\.1297 14\.4421$/ }))

    expect(await screen.findByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    expect(screen.queryByText(/K tomuto místu jsme adresu nenašli/)).not.toBeInTheDocument()
  })

  it("shows the map after a street is picked, and saves the position only once the pin is put down", async () => {
    const street = {
      properties: {
        feature_type: "street",
        name: "Staroměstské náměstí",
        full_address: "Staroměstské náměstí, 110 00 Praha, Česko",
        context: {
          street: { name: "Staroměstské náměstí" },
          postcode: { name: "110 00" },
          place: { name: "Praha" },
          country: { name: "Česko" },
        },
        coordinates: { latitude: 50.0875, longitude: 14.4213 },
      },
    }
    vi.mocked(fetch).mockImplementation((input) =>
      Promise.resolve(
        Response.json(urlOf(input).includes("/reverse") ? CELETNA : { features: [street] }),
      ),
    )
    const { user } = await renderForm(openedOn("place"))
    await user.click(await screen.findByRole("combobox", { name: "Najít adresu" }))
    await user.type(screen.getByPlaceholderText("Ulice a číslo, město"), "Staromě")
    await user.click(await screen.findByRole("option", { name: /Staroměstské náměstí, 110 00/ }))

    const map = await screen.findByRole("button", { name: "Map 50.0875 14.4213" })
    expect(
      screen.queryByText("Poloha adresy je uložená, akce se ukáže na mapě."),
    ).not.toBeInTheDocument()

    await user.click(map)

    expect(await screen.findByRole("button", { name: "Pin 50.5 14.5" })).toBeInTheDocument()
    expect(screen.getByText("Poloha adresy je uložená, akce se ukáže na mapě.")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Celetná 10"))
  })

  it("shows the map on the town of an event saved without a position", async () => {
    const { user } = await renderForm({
      event: {
        ...EXISTING,
        location: { ...EXISTING.location!, latitude: null, longitude: null },
      },
    })
    await continueTo(user, "Místo")

    expect(await screen.findByRole("button", { name: "Map 50.1297 14.4421" })).toBeInTheDocument()
    await continueToNextStep(user)
    expect(await screen.findByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
  })

  it("asks the geocoder for Czech addresses of what was typed", async () => {
    const { user } = await renderForm(openedOn("place"))

    await pickSuggestedAddress(user)

    const [requested] = vi.mocked(fetch).mock.calls.at(-1) ?? []
    const url = new URL(requested as string)
    expect(url.searchParams.get("q")).toBe("Chabařo")
    expect(url.searchParams.get("types")).toBe("address,street")
    expect(url.searchParams.get("country")).toBe("cz,sk")
  })

  it("fills what a street knows and leaves the house number to type", async () => {
    const street = {
      properties: {
        feature_type: "street",
        name: "Chabařovická",
        full_address: "Chabařovická, 182 00 Praha, Česko",
        context: {
          street: { name: "Chabařovická" },
          postcode: { name: "182 00" },
          place: { name: "Praha" },
          country: { name: "Česko" },
        },
        coordinates: { latitude: 50.13, longitude: 14.44 },
      },
    }
    vi.mocked(fetch).mockResolvedValue(Response.json({ features: [street] }))
    const { user } = await renderForm(openedOn("place"))

    await user.click(await screen.findByRole("combobox", { name: "Najít adresu" }))
    await user.type(screen.getByPlaceholderText("Ulice a číslo, město"), "Chabařo")
    await user.click(await screen.findByRole("option", { name: /Chabařovická, 182 00 Praha/ }))

    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická ")
    expect(screen.getByText(/Ulice je vyplněná/)).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Najít adresu" })).toHaveTextContent(
      "Chabařovická, 182 00 Praha, Česko",
    )
    expect(screen.getByLabelText("Město")).toHaveValue("Praha")
    expect(screen.getByLabelText("PSČ")).toHaveValue("182 00")
    await vi.waitFor(() => expect(screen.getByLabelText("Ulice a číslo")).toHaveFocus())
    expect(
      screen.queryByText("Poloha adresy je uložená, akce se ukáže na mapě."),
    ).not.toBeInTheDocument()

    await user.type(screen.getByLabelText("Ulice a číslo"), "4")

    expect(screen.queryByText(/Ulice je vyplněná/)).not.toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Najít adresu" })).toHaveTextContent(
      "Začněte psát ulici a město",
    )
  })

  it("forgets the position once the address is edited by hand", async () => {
    const { user } = await renderForm(openedOn("place"))
    await pickSuggestedAddress(user)

    await user.type(screen.getByLabelText("Ulice a číslo"), "a")

    expect(
      screen.queryByText("Poloha adresy je uložená, akce se ukáže na mapě."),
    ).not.toBeInTheDocument()
    expect(screen.getByText(/Vyberte adresu z nabídky/)).toBeInTheDocument()
  })

  it("sends the position of the picked address with the event", async () => {
    const { onSubmit, user } = await renderForm()
    await fillNameAndWhen(user)
    await continueToNextStep(user)
    await pickSuggestedAddress(user)
    await continueToNextStep(user)
    await screen.findByText("Krok 4 z 5 · Kdo a kolik")
    await continueToNextStep(user)
    await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")
    await user.type(screen.getByLabelText("Popis akce"), "Rekreační hra.")
    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        location: expect.objectContaining({
          street: "Chabařovická 4",
          latitude: 50.1297,
          longitude: 14.4421,
        }) as unknown,
      }),
    )
  })
})

describe("EventForm on a desktop", () => {
  beforeEach(() => setViewport(true))

  const preview = () => screen.getByRole("region", { name: "Takto uvidí akci ostatní" })
  const progress = () => within(screen.getByRole("list"))
  const toWhoStep = async (props: Parameters<typeof renderForm>[0] = {}) => {
    const result = await renderForm(props)
    await fillUpToPlace(result.user)
    await continueToNextStep(result.user)
    await screen.findByRole("heading", { name: "Krok 4 z 5 · Kdo a kolik" })
    return result
  }

  it("shows one step at a time with the preview beside it all the way", async () => {
    const { user } = await renderForm()

    expect(
      screen.getByRole("heading", { name: "Krok 1 z 5 · Aktivita a název" }),
    ).toBeInTheDocument()
    expect(
      progress()
        .getAllByRole("listitem")
        .map((stop) => stop.textContent?.trim()),
    ).toEqual([
      "1 · Aktivita a název",
      "2 · Kdy",
      "3 · Místo",
      "4 · Kdo a kolik",
      "5 · Detaily a zveřejnění",
    ])
    expect(preview()).toBeInTheDocument()
    expect(
      screen.queryByRole("textbox", { name: "Minimální počet účastníků" }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Zveřejnit akci" })).not.toBeInTheDocument()

    await fillUpToPlace(user)
    await continueToNextStep(user)

    expect(await screen.findByRole("textbox", { name: "Minimální počet účastníků" })).toHaveValue(
      "8",
    )
    expect(screen.queryByLabelText("Název")).not.toBeInTheDocument()
    expect(within(preview()).getByText("Čtvrteční florbal")).toBeInTheDocument()
    expect(screen.getByText("Chybí 8 do minima")).toBeInTheDocument()
  })

  it("does not go on until the step is right, and leads to its first error", async () => {
    const { onSubmit, user } = await renderForm()

    await continueToNextStep(user)

    expect(await screen.findByText("Zadejte název akce")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "Krok 1 z 5 · Aktivita a název" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Aktivita" })).toHaveFocus()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("leads to a count with an error", async () => {
    const { user } = await toWhoStep()
    await user.clear(counterValue("Maximální počet účastníků"))
    await user.type(counterValue("Maximální počet účastníků"), "5")

    await continueToNextStep(user)

    expect(await screen.findByText("Maximum musí být alespoň jako minimum")).toBeInTheDocument()
    expect(counterValue("Maximální počet účastníků")).toHaveFocus()
  })

  it("moves on with Enter and publishes with it only on the last step", async () => {
    const { onSubmit, user } = await renderForm()
    await fillNameStep(user)

    await user.type(screen.getByLabelText("Název"), "{Enter}")
    expect(await screen.findByRole("heading", { name: "Krok 2 z 5 · Kdy" })).toHaveFocus()
    setValue("Datum", "2030-01-15")
    setValue("Čas od", "19:00")
    await user.type(screen.getByLabelText("Datum"), "{Enter}")
    await screen.findByRole("heading", { name: "Krok 3 z 5 · Místo" })
    await fillPlaceStep(user)
    await user.type(screen.getByLabelText("PSČ"), "{Enter}")
    await screen.findByRole("heading", { name: "Krok 4 z 5 · Kdo a kolik" })
    await user.type(screen.getByRole("textbox", { name: "Minimální počet účastníků" }), "{Enter}")
    await screen.findByRole("heading", { name: "Krok 5 z 5 · Detaily a zveřejnění" })
    expect(screen.queryByText("Napište pár vět o akci")).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText("Popis akce"), "Rekreační hra.")
    await user.type(screen.getByLabelText("Vybavení (nepovinné)"), "Hokejka{Enter}")

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Čtvrteční florbal", equipment: "Hokejka" }),
    )
  })

  it("goes back by the button and by a finished step, and keeps what was typed", async () => {
    const { user } = await toWhoStep()
    expect(progress().getAllByRole("button")).toHaveLength(3)
    await user.click(counterButton("Maximální počet účastníků", "více"))

    await user.click(screen.getByRole("button", { name: "Zpět na předchozí krok" }))
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
    // Nothing in the progress leads forward past the check of the fields.
    expect(progress().getAllByRole("button")).toHaveLength(2)

    await continueToNextStep(user)
    expect(await screen.findByRole("textbox", { name: "Maximální počet účastníků" })).toHaveValue(
      "13",
    )
    await continueToNextStep(user)
    await screen.findByRole("heading", { name: "Krok 5 z 5 · Detaily a zveřejnění" })
    expect(
      progress().getByRole("button", { name: /Kdo a kolik.*8 až 13 lidí · ručně/ }),
    ).toBeInTheDocument()
    expect(progress().getByRole("button", { name: /Místo.*Chabařovická 4, Praha 8/ })).toBeVisible()
    await user.click(progress().getByRole("button", { name: /Kdy.*út 15\. 1\. · 19:00/ }))
    expect(screen.getByLabelText("Datum")).toHaveValue("2030-01-15")
    await user.click(
      progress().getByRole("button", { name: /Aktivita a název.*Florbal · Čtvrteční florbal/ }),
    )

    expect(screen.getByLabelText("Název")).toHaveValue("  Čtvrteční florbal ")
  })

  it("returns to an earlier step that broke meanwhile instead of failing in silence", async () => {
    let now = new Date(2030, 0, 15, 18, 0)
    const { onSubmit, user } = await toWhoStep({ now: () => now })
    await continueToNextStep(user)
    await user.type(await screen.findByLabelText("Popis akce"), "Rekreační hra.")

    now = new Date(2030, 0, 15, 19, 30)
    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    expect(await screen.findByText("Začátek musí být v budoucnu")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Krok 2 z 5 · Kdy" })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText("Čas od")).toHaveFocus())
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it.each([
    ["who", "Krok 4 z 5 · Kdo a kolik"],
    ["details", "Krok 5 z 5 · Detaily a zveřejnění"],
  ] as const)("comes back from paying to the step it left: %s", async (step, heading) => {
    await renderForm({
      canBePrivate: true,
      restoredDraft: {
        values: { title: "Čtvrteční florbal", description: "Rekreační hra." },
        isPrivate: step === "who",
        step,
      },
    })

    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument()
    expect(within(preview()).getByText("Čtvrteční florbal")).toBeInTheDocument()
    if (step === "who") expect(screen.getByText("Soukromá")).toBeVisible()
    else expect(screen.getByLabelText("Popis akce")).toHaveValue("Rekreační hra.")
  })

  it("says why publishing failed right above the button", async () => {
    const message = "Akci se nepodařilo zveřejnit. Zkuste to prosím znovu."
    await renderForm({
      errorMessage: message,
      restoredDraft: { values: {}, isPrivate: false, step: "details" },
    })

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent(message)
    expect(alert.nextElementSibling).toContainElement(
      screen.getByRole("button", { name: "Zveřejnit akci" }),
    )
  })

  it("asks who the people outside the app are", async () => {
    const { user } = await toWhoStep()
    expect(screen.queryByLabelText("Věk party")).not.toBeInTheDocument()

    await user.click(counterButton("Počet míst obsazených mimo aplikaci", "více"))

    expect(screen.getByRole("textbox", { name: "Muži" })).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Ženy" })).toBeInTheDocument()
    expect(screen.getByLabelText("Věk party")).toBeInTheDocument()
  })

  it("keeps the step and the values when the window gets narrow and wide again", async () => {
    const { user } = await toWhoStep()
    await user.click(counterButton("Maximální počet účastníků", "více"))

    resizeTo(false)
    expect(screen.getByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(counterValue("Maximální počet účastníků")).toHaveValue("13")

    resizeTo(true)
    expect(screen.getByRole("heading", { name: "Krok 4 z 5 · Kdo a kolik" })).toBeInTheDocument()
    expect(counterValue("Maximální počet účastníků")).toHaveValue("13")
  })

  it("starts with the day chosen before the form opened", async () => {
    const { user } = await renderForm({ startDate: "2030-02-03" })
    await fillNameStep(user)
    await continueToNextStep(user)

    await screen.findByRole("heading", { name: "Krok 2 z 5 · Kdy" })
    expect(screen.getByLabelText("Datum")).toHaveValue("2030-02-03")
  })
})

const EXISTING: Event = {
  id: "e1",
  title: "Čtvrteční florbal",
  description: "Přátelský zápas.",
  equipment: null,
  imageUrl: null,
  accessNote: null,
  status: "PUBLISHED",
  visibility: "PUBLIC",
  venueType: "PLACE",
  isAddressPublic: true,
  approvalMode: "MANUAL",
  allowsSubstitutes: true,
  maxSubstitutes: null,
  startAt: new Date(2030, 0, 15, 19, 0),
  endAt: new Date(2030, 0, 15, 20, 30),
  publishedAt: new Date(),
  createdAt: new Date(),
  minParticipants: 8,
  maxParticipants: 12,
  externalOccupiedSpots: 4,
  externalGroups: [],
  approvedCount: 6,
  occupiedSpots: 10,
  missingToMinimum: 0,
  freeSpots: 2,
  fillState: "MINIMUM_REACHED",
  contributionAmount: 80,
  contributionNote: null,
  externalChatUrl: null,
  contact: null,
  location: {
    street: "Chabařovická 4",
    city: "Praha 8",
    postalCode: "182 00",
    country: "Česko",
    placeName: "ZŠ Kobylisy",
    latitude: 50.12,
    longitude: 14.46,
  },
  activity: { id: "a-florbal", name: "Florbal", icon: "florbal" },
  organizerId: "u1",
  cancellationReason: null,
  cancellationNote: null,
}

describe("EventForm editing an event", () => {
  it.each([
    ["PUBLIC", "Veřejná"],
    ["PRIVATE", "Soukromá"],
  ] as const)("says who sees a %s event, without a way to change it", async (visibility, label) => {
    setViewport(true)
    const { user } = await renderForm({ event: { ...EXISTING, visibility }, canBePrivate: true })
    await user.click(screen.getByRole("button", { name: /^Kdo a kolik/ }))

    expect(screen.getByText("Viditelnost se po vytvoření akce nemění.")).toBeVisible()
    expect(screen.getByText(label)).toBeVisible()
    expect(screen.queryByRole("button", { name: /funkce Premium/ })).not.toBeInTheDocument()
  })

  // Six approved and four from outside the app hold ten of the twelve seats.
  it("counts the approved people into the preview and the minimum", async () => {
    setViewport(true)
    await renderForm({ event: EXISTING })

    const preview = screen.getByRole("region", { name: "Takto uvidí akci ostatní" })
    expect(within(preview).getByText("Poslední 2 místa")).toBeInTheDocument()
    expect(screen.getByText("Minimum splněno")).toBeInTheDocument()
  })

  it("counts them on a phone too", async () => {
    const { user } = await renderForm({ event: EXISTING })

    await continueTo(user, "Kdo a kolik")
    expect(screen.getByText("Minimum splněno")).toBeInTheDocument()
    await continueTo(user, "Detaily a zveřejnění")
    const preview = screen.getByRole("region", { name: "Takto uvidí akci ostatní" })
    expect(within(preview).getByText("Poslední 2 místa")).toBeInTheDocument()
  })

  it("starts with the values of the event", async () => {
    const { user } = await renderForm({ event: EXISTING })

    expect(screen.getByRole("heading", { level: 1, name: "Upravit akci" })).toBeInTheDocument()
    expect(screen.getByLabelText("Název")).toHaveValue("Čtvrteční florbal")
    await continueTo(user, "Kdy")
    expect(screen.getByLabelText("Datum")).toHaveValue("2030-01-15")
    expect(screen.getByLabelText("Čas od")).toHaveValue("19:00")
    await continueTo(user, "Místo")
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
  })

  it("saves the changed values", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    await user.clear(screen.getByLabelText("Název"))
    await user.type(screen.getByLabelText("Název"), "Páteční florbal")
    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Páteční florbal", activityId: "a-florbal" }),
    )
  })

  it("saves the photo picked from the app's pictures", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Změnit fotku" }))
    await user.click(await screen.findByRole("button", { name: "Volejbal" }))
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ imageUrl: "volejbal" }))
  })

  it("takes the photo away when none is chosen", async () => {
    const { onSubmit, user } = await renderForm({
      event: { ...EXISTING, imageUrl: "florbal" },
    })

    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Změnit fotku" }))
    await user.click(await screen.findByRole("button", { name: /Bez fotky/ }))
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ imageUrl: null }))
  })

  it("shows an older photo that is an address as the chosen one in the picker", async () => {
    const { user } = await renderForm({
      event: { ...EXISTING, imageUrl: "https://example.com/photo.jpg" },
    })

    await continueTo(user, "Detaily a zveřejnění")
    expect(document.querySelector('img[src="https://example.com/photo.jpg"]')).not.toBeNull()
    await user.click(screen.getByRole("button", { name: "Změnit fotku" }))

    const tile = await screen.findByRole("button", { name: /Váš obrázek/ })
    expect(tile).toHaveAttribute("aria-pressed", "true")
  })

  it("does not send an older photo that is an address, so the event keeps it", async () => {
    const { onSubmit, user } = await renderForm({
      event: { ...EXISTING, imageUrl: "https://example.com/photo.jpg" },
    })

    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.not.objectContaining({ imageUrl: expect.anything() as unknown }),
    )
  })

  it("saves the note on how to get in, trimmed, and refuses one over 500 characters", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    await continueTo(user, "Místo")
    const note = screen.getByLabelText(/Jak se dostat dovnitř/)
    await user.click(note)
    await user.paste("a".repeat(501))
    await continueToNextStep(user)
    expect(await screen.findByText("Maximálně 500 znaků")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/Jak se dostat dovnitř/))
    await user.type(screen.getByLabelText(/Jak se dostat dovnitř/), "  Kód 1234  ")
    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ accessNote: "Kód 1234" }))
  })

  it("saves the chat link and the contact, and refuses what does not fit them", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    await continueTo(user, "Detaily a zveřejnění")
    await user.type(screen.getByLabelText(/Odkaz na skupinový chat/), "chat.whatsapp.com/abc")
    await user.type(screen.getByLabelText(/Kontakt na organizátora/), "2026-11-06")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(
      await screen.findByText("Zadejte odkaz, který začíná na http:// nebo https://"),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Zadejte e-mail nebo telefon, např. +420 777 123 456"),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText(/Odkaz na skupinový chat/))
    await user.type(
      screen.getByLabelText(/Odkaz na skupinový chat/),
      "https://chat.whatsapp.com/abc",
    )
    await user.clear(screen.getByLabelText(/Kontakt na organizátora/))
    await user.type(screen.getByLabelText(/Kontakt na organizátora/), "+420 777 123 456")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        externalChatUrl: "https://chat.whatsapp.com/abc",
        contact: "+420 777 123 456",
      }),
    )
  })

  // Lowering the seats outside the app needs the composition lowered too.
  it("starts with the composition of the event and refuses fewer seats than it holds", async () => {
    const { onSubmit, user } = await renderForm({
      event: {
        ...EXISTING,
        externalOccupiedSpots: 5,
        externalGroups: [
          { gender: "MALE", age: 25, count: 3 },
          { gender: "FEMALE", age: 30, count: 2 },
        ],
      },
    })

    await continueTo(user, "Kdo a kolik")
    expect(counterValue("Muži")).toHaveValue("3")
    expect(counterValue("Ženy")).toHaveValue("2")
    // Saved with two ages: one age now, their average.
    expect(screen.getByLabelText("Věk party")).toHaveValue("27")
    await user.click(counterButton("Počet míst obsazených mimo aplikaci", "méně"))
    await user.click(counterButton("Počet míst obsazených mimo aplikaci", "méně"))
    await continueToNextStep(user)

    expect(
      await screen.findByText("Ve složení je víc lidí (5) než míst mimo aplikaci (3)."),
    ).toBeInTheDocument()
    expect(screen.getByText("Krok 4 z 5 · Kdo a kolik")).toBeInTheDocument()

    await user.click(counterButton("Ženy", "méně"))
    await user.click(counterButton("Ženy", "méně"))
    await continueToNextStep(user)
    await screen.findByText("Krok 5 z 5 · Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          externalOccupiedSpots: 3,
          externalGroups: [{ count: 3, gender: "MALE", age: 27 }],
        }),
      ),
    )
  })

  it("refuses a maximum below the seats already taken", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    await continueTo(user, "Kdo a kolik")
    await user.click(counterButton("Maximální počet účastníků", "méně"))
    await user.click(counterButton("Maximální počet účastníků", "méně"))
    await user.click(counterButton("Maximální počet účastníků", "méně"))
    await continueToNextStep(user)

    expect(
      await screen.findByText("Maximum nemůže být menší než obsazená místa (10)"),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("edits an online event without asking for an address", async () => {
    const online: Event = { ...EXISTING, venueType: "ONLINE", location: null }
    const { onSubmit, user } = await renderForm({ event: online })

    // One step fewer, not an empty one.
    expect(screen.getByText("Krok 1 ze 4 · Aktivita a název")).toBeInTheDocument()
    await continueTo(user, "Kdy")
    await continueToNextStep(user)
    expect(await screen.findByText("Krok 3 ze 4 · Kdo a kolik")).toBeInTheDocument()
    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        venueType: "ONLINE",
        location: undefined,
        isAddressPublic: false,
      }),
    )
  })

  // An edit starts from the organizer's earlier choice.
  it.each([
    [true, "Všichni hned"],
    [false, "Až schválení účastníci"],
  ])("starts an edit with the address public: %s", async (isAddressPublic, label) => {
    const { user } = await renderForm({ event: { ...EXISTING, isAddressPublic } })
    await continueTo(user, "Místo")

    expect(screen.getByRole("radio", { name: label })).toBeChecked()
  })
})

describe("EventForm editing an event on a desktop", () => {
  beforeEach(() => setViewport(true))

  const section = (name: RegExp) => screen.getByRole("button", { name })

  it("says what every section holds and opens only the one to change", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })

    expect(section(/^Aktivita a název/)).toHaveTextContent("Florbal · Čtvrteční florbal")
    expect(section(/^Kdy/)).toHaveTextContent("út 15. 1. 2030 · 19:00–20:30")
    expect(section(/^Místo/)).toHaveTextContent("ZŠ Kobylisy, Chabařovická 4, Praha 8")
    expect(section(/^Kdo a kolik/)).toHaveTextContent("8 až 12 lidí · ručně · 80 Kč")
    expect(section(/^Detaily/)).toHaveTextContent("Bez fotky · Přátelský zápas.")
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Název")).not.toBeInTheDocument()

    await user.click(section(/^Kdy/))
    setValue("Čas od", "18:00")
    expect(section(/^Kdy/)).toHaveTextContent("18:00–19:30")
    await user.click(section(/^Kdy/))
    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Čtvrteční florbal",
        startAt: new Date("2030-01-15T18:00:00").toISOString(),
      }),
    )
  })

  it("gives every section a heading right under the title of the page", async () => {
    await renderForm({ event: EXISTING })

    expect(screen.getByRole("heading", { level: 1, name: "Upravit akci" })).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(5)
  })

  it("stays open with hours that lead past the last date there is", async () => {
    const { user } = await renderForm({ event: EXISTING })
    await user.click(section(/^Kdy/))
    await user.click(screen.getByRole("radio", { name: "Upřesnit" }))

    setValue("Hodiny", "9999999999")

    expect(section(/^Kdy/)).toHaveTextContent("út 15. 1. 2030 · 19:00")
    expect(screen.getByLabelText("Hodiny")).toHaveValue(9999999999)
  })

  it("opens a closed section with an error when saving is refused", async () => {
    const { onSubmit, user } = await renderForm({ event: EXISTING })
    await user.click(section(/^Aktivita a název/))
    await user.clear(screen.getByLabelText("Název"))
    await user.click(section(/^Aktivita a název/))
    expect(screen.queryByLabelText("Název")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Uložit změny" }))

    expect(await screen.findByText("Zadejte název akce")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText("Název")).toHaveFocus())
    expect(screen.queryByLabelText("Čas od")).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("has no section for the place of an online event", async () => {
    await renderForm({ event: { ...EXISTING, venueType: "ONLINE", location: null } })

    expect(screen.queryByRole("button", { name: /^Místo/ })).not.toBeInTheDocument()
    expect(section(/^Kdy/)).toBeInTheDocument()
  })

  it("says why saving failed at the button", async () => {
    await renderForm({ event: EXISTING, errorMessage: "Změny se nepodařilo uložit." })

    const beside = within(screen.getByRole("complementary"))
    expect(beside.getByRole("alert")).toHaveTextContent("Změny se nepodařilo uložit.")
    expect(beside.getByRole("button", { name: "Uložit změny" })).toBeEnabled()
  })
})

describe("EventForm repeating an event", () => {
  const PAST: Event = {
    ...EXISTING,
    status: "FINISHED",
    startAt: new Date(2026, 9, 1, 19, 0),
    endAt: new Date(2026, 9, 1, 21, 0),
  }
  const dayChoice = () => screen.getByRole("radiogroup", { name: "Kdy to zopakujete?" })

  it("fills in everything but the day and publishes a new event", async () => {
    const { onSubmit, user } = await renderForm({ repeated: PAST })

    expect(screen.getByRole("heading", { level: 1, name: "Nová akce" })).toBeInTheDocument()
    // Opened on the day, the one thing to fill in; the name is a step back.
    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
    expect(screen.getByLabelText("Čas od")).toHaveValue("19:00")
    expect(screen.queryByLabelText("Datum")).not.toBeInTheDocument()
    expect(screen.getByText(/19:00–21:00 jako minule/)).toHaveTextContent("Čtvrteční florbal")

    const days = within(dayChoice()).getAllByRole("radio")
    expect(days).toHaveLength(4)
    for (const day of days) expect(day).not.toBeChecked()
    const [first] = days
    if (!first) throw new Error("no day offered")
    expect(first).toHaveTextContent(/^Čt/)
    await user.click(first)
    await continueTo(user, "Detaily a zveřejnění")
    await user.click(screen.getByRole("button", { name: "Zveřejnit akci" }))

    expect(onSubmit).toHaveBeenCalledOnce()
    const input = onSubmit.mock.calls[0]?.[0] as { startAt: string; endAt: string }
    expect(input).toMatchObject({ title: "Čtvrteční florbal", maxParticipants: 12 })
    const start = new Date(input.startAt)
    expect(start.getTime()).toBeGreaterThan(Date.now())
    expect([start.getDay(), start.getHours()]).toEqual([4, 19])
    expect(new Date(input.endAt).getTime() - start.getTime()).toBe(2 * 60 * 60 * 1000)
  })

  it("does not go on without a day", async () => {
    const { user } = await renderForm({ repeated: PAST })
    await continueToNextStep(user)

    expect(await screen.findByText("Zadejte datum")).toBeInTheDocument()
    expect(within(dayChoice()).getAllByRole("radio")).toHaveLength(4)
    expect(screen.getByText("Krok 2 z 5 · Kdy")).toBeInTheDocument()
  })

  it("takes any other day from the date field, still there a step later", async () => {
    const { user } = await renderForm({ repeated: PAST })
    await user.click(within(dayChoice()).getByRole("radio", { name: "Jiný den" }))
    setValue("Datum", "2030-01-15")
    await continueTo(user, "Místo")
    await user.click(screen.getByRole("button", { name: "Zpět na předchozí krok" }))

    expect(screen.getByLabelText("Datum")).toHaveValue("2030-01-15")
    expect(within(dayChoice()).getByRole("radio", { name: "Jiný den" })).toBeChecked()
  })

  it("asks for the day first on a desktop too", async () => {
    setViewport(true)
    const { user } = await renderForm({ repeated: PAST })
    expect(
      screen.getByRole("button", { name: /Aktivita a název.*Florbal · Čtvrteční florbal/ }),
    ).toBeInTheDocument()

    await continueToNextStep(user)
    expect(await screen.findByText("Zadejte datum")).toBeInTheDocument()
    const [first] = within(dayChoice()).getAllByRole("radio")
    if (!first) throw new Error("no day offered")
    await user.click(first)
    await continueToNextStep(user)

    expect(await screen.findByRole("heading", { name: "Krok 3 z 5 · Místo" })).toBeInTheDocument()
    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("Chabařovická 4")
  })

  it("asks for an address after an online event: a new one is always at a place", async () => {
    const { user } = await renderForm({
      repeated: { ...PAST, venueType: "ONLINE", location: null },
    })
    await user.click(within(dayChoice()).getAllByRole("radio")[0]!)
    await continueTo(user, "Místo")

    expect(screen.getByLabelText("Ulice a číslo")).toHaveValue("")
  })
})
