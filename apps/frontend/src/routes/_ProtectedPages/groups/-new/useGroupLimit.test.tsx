import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { GroupLimitError } from "@/features/group/api/createGroup"
import { groupKeys } from "@/features/group/api/groupKeys"
import { premiumKeys } from "@/features/premium/api/premiumKeys"

import { useGroupLimit } from "./useGroupLimit"

const OWNED = { id: "g1", name: "Letná", myRole: "OWNER", status: "ACTIVE" }

const limitOf = (
  { isPremium, groups }: { isPremium?: boolean; groups: object[] },
  refusal: Error | null = null,
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, enabled: false } },
  })
  if (isPremium !== undefined) queryClient.setQueryData(premiumKeys.subscription(), { isPremium })
  queryClient.setQueryData(groupKeys.mine(), groups)
  return renderHook(() => useGroupLimit(refusal), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  }).result.current
}

describe("useGroupLimit", () => {
  it("names the owned group before the form is filled in", () => {
    expect(limitOf({ isPremium: false, groups: [OWNED] })).toEqual([OWNED])
  })

  it.each([
    ["with premium", { isPremium: true, groups: [OWNED] }],
    ["until it is known whether there is premium", { groups: [OWNED] }],
    [
      "as an admin of someone else's",
      { isPremium: false, groups: [{ ...OWNED, myRole: "ADMIN" }] },
    ],
    ["with a cancelled one", { isPremium: false, groups: [{ ...OWNED, status: "CANCELLED" }] }],
  ])("says nothing %s", (_name, state) => {
    expect(limitOf(state)).toBeNull()
  })

  it("believes the server over what the page knows", () => {
    const groups = [{ id: "g9", name: "Nová" }]
    expect(limitOf({ isPremium: true, groups: [] }, new GroupLimitError(groups))).toEqual(groups)
  })
})
