import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"

// The suggestions need a map token; the tests give one and answer the geocoder themselves.
vi.mock("@/config/env", () => ({
  env: {
    VITE_API_URL: "http://api.test/api",
    VITE_BETTER_AUTH_URL: "http://api.test",
    VITE_MAPBOX_TOKEN: "test-token",
  },
}))

const feature = (type: "address" | "street", name: string, fullAddress: string) => ({
  properties: {
    feature_type: type,
    name,
    full_address: fullAddress,
    context: {
      [type]: { name },
      postcode: { name: "110 00" },
      place: { name: "Praha" },
      country: { name: "Česko" },
    },
    coordinates: { latitude: 50.08, longitude: 14.42 },
  },
})

const ANSWER = {
  features: [
    feature("street", "Vodičkova", "Vodičkova, 110 00 Praha, Česko"),
    feature("address", "Vodičkova 3", "Vodičkova 3, 110 00 Praha, Česko"),
  ],
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json(ANSWER))),
  )
})

afterEach(() => vi.unstubAllGlobals())

const renderSearch = async (props: Partial<Parameters<typeof AddressSearch>[0]> = {}) => {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AddressSearch
        value=""
        placeholder="Najít adresu"
        onSelect={onSelect}
        {...props}
      />
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole("combobox"))
  return { onSelect, user }
}

const type = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.keyboard(text)
}

describe("AddressSearch streets", () => {
  it("asks only for exact addresses when a street can be used neither as it is nor by a handler", async () => {
    const { user } = await renderSearch()
    await type(user, "Vodičk")
    await screen.findByRole("option", { name: /Vodičkova 3/ })

    const [requested] = vi.mocked(fetch).mock.calls.at(-1) ?? []
    expect(new URL(requested as string).searchParams.get("types")).toBe("address")
  })

  it("picks a street as it is where a street is allowed", async () => {
    const { onSelect, user } = await renderSearch({ isStreetAllowed: true })
    await type(user, "Vodičk")
    await user.click(await screen.findByRole("option", { name: "Vodičkova, 110 00 Praha, Česko" }))

    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ street: "Vodičkova", city: "Praha", postalCode: "110 00" }),
    )
    expect(onSelect.mock.calls[0]?.[0]).not.toHaveProperty("isStreet")
    const [requested] = vi.mocked(fetch).mock.calls.at(-1) ?? []
    expect(new URL(requested as string).searchParams.get("types")).toBe("address,street")
  })

  it("hands a street to its own handler, not to onSelect, where it is not allowed as it is", async () => {
    const onSelectStreet = vi.fn()
    const { onSelect, user } = await renderSearch({ onSelectStreet })
    await type(user, "Vodičk")
    await user.click(await screen.findByRole("option", { name: "Vodičkova, 110 00 Praha, Česko" }))

    expect(onSelectStreet).toHaveBeenCalledWith(expect.objectContaining({ street: "Vodičkova" }))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it("asks only for exact addresses once a house number is typed", async () => {
    const { user } = await renderSearch()
    await type(user, "Vodičkova 3")
    await screen.findByRole("option", { name: /Vodičkova 3/ })

    const [requested] = vi.mocked(fetch).mock.calls.at(-1) ?? []
    expect(new URL(requested as string).searchParams.get("types")).toBe("address")
  })

  it("takes over the focus only as the list closes after a street was picked", async () => {
    const onCloseAutoFocus = vi.fn()
    const { user } = await renderSearch({ onSelectStreet: vi.fn(), onCloseAutoFocus })
    await type(user, "Vodičk")
    await user.click(await screen.findByRole("option", { name: "Vodičkova, 110 00 Praha, Česko" }))
    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("combobox"))
    await user.keyboard("{Escape}")
    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1)
  })
})

describe("AddressSearch towns", () => {
  const town = (name: string, latitude: number) => ({
    properties: {
      feature_type: "place",
      name,
      full_address: `${name}, Česko`,
      context: { place: { name }, country: { name: "Česko" } },
      coordinates: { latitude, longitude: 14 },
    },
  })
  const answerWith = (...features: ReturnType<typeof town>[]) =>
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(Response.json({ features })))

  it("finds a town of two letters where a town can be picked", async () => {
    answerWith(town("Aš", 50.22))
    const { onSelect, user } = await renderSearch({ isTownAllowed: true })
    await type(user, "Aš")
    await user.click(await screen.findByRole("option", { name: /Aš/ }))

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ city: "Aš" }))
  })

  it("does not ask for an address by two letters", async () => {
    const { user } = await renderSearch()
    await type(user, "Aš")

    expect(screen.getByText("Napište aspoň 3 znaky adresy")).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("reaches the second of two towns of one name with the arrows", async () => {
    answerWith(town("Lhota", 49.1), town("Lhota", 50.2))
    const { onSelect, user } = await renderSearch({ isTownAllowed: true })
    await type(user, "Lhota")
    await screen.findAllByRole("option", { name: /Lhota/ })
    await user.keyboard("{ArrowDown}{Enter}")

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ latitude: 50.2 }))
  })
})
