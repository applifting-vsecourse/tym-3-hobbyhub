import { describe, expect, it } from "vitest"

import { SETTINGS_GROUPS, settingsGroupForPath } from "@/features/settings/lib/settingsGroups"

describe("settingsGroupForPath", () => {
  it.each(SETTINGS_GROUPS.map(({ id, to }) => [to, id]))("finds %s", (path, id) => {
    expect(settingsGroupForPath(path)).toBe(id)
  })

  it.each(["/profile/settings", "/profile/settings/"])(
    "counts %s as the first group, which is open there on a computer",
    (path) => {
      expect(settingsGroupForPath(path)).toBe("account")
    },
  )

  it("finds none elsewhere", () => {
    expect(settingsGroupForPath("/profile")).toBeNull()
  })

  // Deleting the account is in it and stays apart from the rest.
  it("keeps the account's data last", () => {
    expect(SETTINGS_GROUPS.at(-1)?.id).toBe("data")
  })
})
