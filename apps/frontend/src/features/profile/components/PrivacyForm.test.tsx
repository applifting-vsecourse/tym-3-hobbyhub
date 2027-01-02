import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { HTTPError } from "@/lib/api-client"
import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { profileKeys } from "@/features/profile/api/profileKeys"
import type { Profile, UpdateLocationInput } from "@/features/profile/api/profileSchemas"
import { PrivacyForm } from "@/features/profile/components/PrivacyForm"

const requests = vi.hoisted(() => ({
  updateProfile: vi.fn(),
  updateInterests: vi.fn(),
  updateLocation: vi.fn(),
  removeLocation: vi.fn(),
  updatePrivateDetails: vi.fn(),
}))
vi.mock("@/features/profile/api/profileRequests", () => requests)

const profile: Profile = {
  name: "Jana",
  nicknameChangeableFrom: null,
  joinedAt: new Date("2026-09-01T10:00:00Z"),
  bio: null,
  image: null,
  cover: null,
  gender: "FEMALE",
  birthYear: 1990,
  interests: [],
  address: null,
  travelRadiusKm: null,
  friendsSeeEventHistory: true,
  friendsSeeUpcomingEvents: false,
  ratings: { asOrganizer: { count: 0, average: null }, asParticipant: { count: 0, average: null } },
}

const address = {
  street: "Sokolovská 12",
  district: null,
  city: "Praha 8",
  postalCode: "186 00",
  country: "Česko",
  latitude: 50.0942,
  longitude: 14.4421,
}
const withAddress: Profile = { ...profile, address, travelRadiusKm: 40 }
const withoutYear: Profile = { ...profile, gender: null, birthYear: null }

/** What the server has; the requests answer with it, as the real ones do. */
let server: Profile = profile

/** The form over the cached profile, as the page shows it. */
function CachedForm() {
  const { data } = useQuery({
    queryKey: profileKeys.me(),
    queryFn: () => Promise.resolve(server),
    staleTime: Infinity,
  })
  return data ? <PrivacyForm profile={data} /> : null
}

const renderForm = async (shown: Profile = profile) => {
  server = shown
  const client = new QueryClient()
  client.setQueryData(profileKeys.me(), shown)
  const result = await renderWithRouter(
    <QueryClientProvider client={client}>
      <CachedForm />
    </QueryClientProvider>,
  )
  return { ...result, client }
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Uložit" }))

const refusal = (status: number, code: string) =>
  Object.assign(
    new HTTPError(
      new Response("{}", { status }),
      new Request("http://x/api/profile/private"),
      {} as never,
    ),
    { data: apiErrorBody([code]) },
  )

const pickGender = async (name: string) => {
  await userEvent.click(screen.getByRole("combobox", { name: "Pohlaví" }))
  await userEvent.click(await screen.findByRole("option", { name }))
}

describe("PrivacyForm", () => {
  beforeEach(() => {
    for (const request of Object.values(requests)) request.mockReset()
    const answerWith = (changes: Partial<Profile>) => {
      server = { ...server, ...changes }
      return Promise.resolve(server)
    }
    requests.updateLocation.mockImplementation(
      ({ travelRadiusKm, ...address }: UpdateLocationInput) =>
        answerWith({ address, travelRadiusKm }),
    )
    requests.updatePrivateDetails.mockImplementation(answerWith)
    requests.removeLocation.mockImplementation(() =>
      answerWith({ address: null, travelRadiusKm: null }),
    )
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })

  it("stays on the page and says what was saved, until the next change", async () => {
    await renderForm()
    const upcoming = screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" })

    await userEvent.click(upcoming)
    await save()

    expect(await screen.findByRole("status")).toHaveTextContent("Nastavení je uložené.")
    await userEvent.click(upcoming)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  // Only the button waits for the save, the fields do not.
  it("keeps a change made while saving as unsaved", async () => {
    let finish: (saved: Profile) => void = () => undefined
    requests.updatePrivateDetails.mockImplementationOnce(
      () => new Promise<Profile>((resolve) => (finish = resolve)),
    )
    const { navigateAway } = await renderForm()
    const history = screen.getByRole("switch", { name: "Přátelé vidí moji historii akcí" })

    await userEvent.click(screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" }))
    await save()
    await userEvent.click(history)
    act(() => finish({ ...profile, friendsSeeUpcomingEvents: true }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Uložit" })).toBeEnabled())

    expect(history).not.toBeChecked()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    navigateAway()
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("does not send the address along with a switch", async () => {
    await renderForm(withAddress)

    await userEvent.click(screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" }))
    await save()

    expect(await screen.findByRole("status")).toBeInTheDocument()
    expect(requests.updatePrivateDetails).toHaveBeenCalledTimes(1)
    expect(requests.updateLocation).not.toHaveBeenCalled()
  })

  it("asks before leaving with a change that was not saved", async () => {
    const { navigateAway } = await renderForm()

    await userEvent.click(screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" }))
    navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  describe("what friends see", () => {
    const history = () => screen.getByRole("switch", { name: "Přátelé vidí moji historii akcí" })
    const upcoming = () => screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" })

    it("shows the history on and the upcoming events off by default", async () => {
      await renderForm()

      expect(history()).toBeChecked()
      expect(upcoming()).not.toBeChecked()
    })

    it("shows what was saved", async () => {
      await renderForm({
        ...profile,
        friendsSeeEventHistory: false,
        friendsSeeUpcomingEvents: true,
      })

      expect(history()).not.toBeChecked()
      expect(upcoming()).toBeChecked()
    })

    it("saves both switches only with Uložit, and nothing else", async () => {
      await renderForm()

      await userEvent.click(upcoming())
      expect(upcoming()).toBeChecked()
      expect(requests.updatePrivateDetails).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole("button", { name: "Uložit" }))

      await waitFor(() => expect(requests.updatePrivateDetails).toHaveBeenCalled())
      expect(requests.updatePrivateDetails.mock.calls[0]?.[0]).toEqual({
        friendsSeeEventHistory: true,
        friendsSeeUpcomingEvents: true,
      })
      expect(requests.updateLocation).not.toHaveBeenCalled()
    })

    it("saves the switches together with a corrected gender in one request", async () => {
      await renderForm()

      await userEvent.click(history())
      await userEvent.click(screen.getByRole("combobox", { name: "Pohlaví" }))
      await userEvent.click(await screen.findByRole("option", { name: "Muž" }))
      await userEvent.click(screen.getByRole("button", { name: "Uložit" }))

      await waitFor(() => expect(requests.updatePrivateDetails).toHaveBeenCalled())
      expect(requests.updatePrivateDetails).toHaveBeenCalledTimes(1)
      expect(requests.updatePrivateDetails.mock.calls[0]?.[0]).toEqual({
        gender: "MALE",
        birthYear: 1990,
        friendsSeeEventHistory: false,
        friendsSeeUpcomingEvents: false,
      })
    })

    it("toggles a switch from its label", async () => {
      await renderForm()

      await userEvent.click(screen.getByText("Přátelé vidí moji historii akcí"))
      expect(history()).not.toBeChecked()
    })
  })

  // ADR-0059.
  describe("the year of birth", () => {
    it("is shown but cannot be changed once given", async () => {
      await renderForm()

      const birthYear = screen.getByLabelText("Rok narození")
      expect(birthYear).toHaveValue("1990")
      expect(birthYear).toBeDisabled()
      expect(birthYear).toHaveAccessibleDescription("Rok narození už změnit nejde.")
    })

    it("goes along with a corrected gender as it is", async () => {
      await renderForm()

      await pickGender("Muž")
      await save()

      await waitFor(() => expect(requests.updatePrivateDetails).toHaveBeenCalled())
      expect(requests.updatePrivateDetails.mock.calls[0]?.[0]).toEqual({
        gender: "MALE",
        birthYear: 1990,
      })
    })

    it("can be filled in once by an account without one, then it locks", async () => {
      await renderForm(withoutYear)

      const birthYear = screen.getByLabelText("Rok narození")
      expect(birthYear).toBeEnabled()
      await pickGender("Žena")
      await userEvent.type(birthYear, "1985")
      await save()

      await waitFor(() => expect(requests.updatePrivateDetails).toHaveBeenCalled())
      expect(requests.updatePrivateDetails.mock.calls[0]?.[0]).toEqual({
        gender: "FEMALE",
        birthYear: 1985,
      })
      await waitFor(() => expect(birthYear).toBeDisabled())
      expect(birthYear).toHaveValue("1985")
    })

    it.each([
      [String(new Date().getFullYear() - 17), "Registrace je možná až od 18 let"],
      ["1899", "Zadejte rok narození jako čtyřmístné číslo od 1900 do letoška"],
      ["", "Zadejte rok narození"],
    ])("refuses %p and says why", async (year, message) => {
      await renderForm(withoutYear)

      await pickGender("Žena")
      if (year) await userEvent.type(screen.getByLabelText("Rok narození"), year)
      await save()

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(requests.updatePrivateDetails).not.toHaveBeenCalled()
    })

    // From another tab. The typed year can never be saved, so it must not
    // stand in the way of everything else.
    it("gives way to the one filled in elsewhere, and the next save passes", async () => {
      await renderForm(withoutYear)
      server = { ...withoutYear, gender: "FEMALE", birthYear: 1992 }
      requests.updatePrivateDetails.mockRejectedValueOnce(refusal(409, "BIRTH_YEAR_LOCKED"))

      const upcoming = screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" })
      await userEvent.click(upcoming)
      await pickGender("Žena")
      await userEvent.type(screen.getByLabelText("Rok narození"), "1985")
      await save()

      expect(await screen.findByText(/Nastavení se nepodařilo uložit/)).toBeInTheDocument()
      const birthYear = screen.getByLabelText("Rok narození")
      await waitFor(() => expect(birthYear).toBeDisabled())
      expect(birthYear).toHaveValue("1992")
      // What the user set stays on screen.
      expect(upcoming).toBeChecked()

      await save()

      expect(await screen.findByRole("status")).toBeInTheDocument()
      expect(requests.updatePrivateDetails.mock.calls[1]?.[0]).toEqual({
        friendsSeeEventHistory: true,
        friendsSeeUpcomingEvents: true,
      })
    })

    // The form checks the same rules, so this needs the two to disagree, e.g.
    // the year turned over meanwhile.
    it("says at the field what the server refused, and that the switches wait for it", async () => {
      requests.updatePrivateDetails.mockRejectedValueOnce(refusal(400, "UNDERAGE"))
      await renderForm(withoutYear)

      const upcoming = screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" })
      await userEvent.click(upcoming)
      await pickGender("Žena")
      await userEvent.type(screen.getByLabelText("Rok narození"), "1985")
      await save()

      expect(await screen.findByText("Registrace je možná až od 18 let")).toBeInTheDocument()
      expect(screen.getByText(/Soukromé údaje jsme neuložili/)).toBeInTheDocument()
      expect(screen.queryByText("Nastavení je uložené.")).not.toBeInTheDocument()
      expect(upcoming).toBeChecked()
    })
  })

  describe("the travel distance", () => {
    it("waits for an address", async () => {
      await renderForm()

      expect(screen.queryByRole("slider")).not.toBeInTheDocument()
      expect(screen.getByText(/Dojezd nastavíte, až vyplníte adresu/)).toBeInTheDocument()
    })

    it("is saved together with the address it is counted from", async () => {
      await renderForm(withAddress)

      const slider = screen.getByRole("slider", { name: "Dojezd" })
      expect(slider).toHaveAttribute("aria-valuenow", "40")
      slider.focus()
      await userEvent.keyboard("{ArrowRight}")
      await save()

      await waitFor(() => expect(requests.updateLocation).toHaveBeenCalled())
      expect(requests.updateLocation.mock.calls[0]?.[0]).toEqual({
        ...address,
        travelRadiusKm: 45,
      })
      expect(requests.updatePrivateDetails).not.toHaveBeenCalled()
    })

    it("is not sent again when only the private details failed", async () => {
      requests.updatePrivateDetails.mockRejectedValueOnce(new Error("down"))
      await renderForm(withAddress)

      screen.getByRole("slider", { name: "Dojezd" }).focus()
      await userEvent.keyboard("{ArrowRight}")
      await userEvent.click(screen.getByRole("switch", { name: "Přátelé vidí moje budoucí akce" }))
      await save()
      expect(await screen.findByText(/Nastavení se nepodařilo uložit/)).toBeInTheDocument()

      await save()

      await waitFor(() => expect(requests.updatePrivateDetails).toHaveBeenCalledTimes(2))
      expect(requests.updateLocation).toHaveBeenCalledTimes(1)
    })
  })

  describe("location privacy", () => {
    it("says who sees the location and that no history is kept", async () => {
      await renderForm()

      expect(screen.getByText(/Lokalitu z uživatelů vidíte jen vy/)).toBeInTheDocument()
      expect(screen.getByText(/neukládá historii polohy/)).toBeInTheDocument()
    })

    it("offers no removal while there is no location", async () => {
      await renderForm()

      expect(screen.queryByRole("button", { name: "Odstranit lokalitu" })).not.toBeInTheDocument()
    })

    it("removes the whole location only after the confirmation", async () => {
      await renderForm(withAddress)

      await userEvent.click(screen.getByRole("button", { name: "Odstranit lokalitu" }))
      expect(requests.removeLocation).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole("button", { name: "Odstranit" }))

      await waitFor(() => expect(requests.removeLocation).toHaveBeenCalledTimes(1))
      await waitFor(() =>
        expect(
          screen.queryByRole("button", { name: "Odstranit lokalitu" }),
        ).not.toBeInTheDocument(),
      )
    })

    it("keeps the location when the removal is declined or fails", async () => {
      requests.removeLocation.mockRejectedValue(new Error("offline"))
      await renderForm(withAddress)

      await userEvent.click(screen.getByRole("button", { name: "Odstranit lokalitu" }))
      await userEvent.click(screen.getByRole("button", { name: "Ponechat" }))
      expect(requests.removeLocation).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole("button", { name: "Odstranit lokalitu" }))
      await userEvent.click(screen.getByRole("button", { name: "Odstranit" }))

      expect(await screen.findByText(/nepodařilo odstranit/)).toBeInTheDocument()
      // The open dialog hides the page behind it from the accessibility tree.
      expect(
        screen.getByRole("button", { name: "Odstranit lokalitu", hidden: true }),
      ).toBeInTheDocument()
    })
  })
})
