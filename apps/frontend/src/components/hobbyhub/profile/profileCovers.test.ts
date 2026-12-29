import { describe, expect, it } from "vitest"

import { ACTIVITY_KEYS } from "@/components/hobbyhub/activity/ActivityIcon"
import {
  COVER_IDS,
  COVERS,
  coverSrc,
  defaultCoverId,
  isPremiumCoverId,
  PREMIUM_COVER_IDS,
  PREMIUM_COVERS,
} from "@/components/hobbyhub/profile/profileCovers"

describe("profile covers", () => {
  it("has at least 20 of them, and one for every sport the app knows", () => {
    expect(COVER_IDS.length).toBeGreaterThanOrEqual(20)
    for (const activity of ACTIVITY_KEYS) expect(COVER_IDS).toContain(activity)
  })

  it("defaults to the cover of the first sport, or to the people", () => {
    expect(defaultCoverId("florbal")).toBe("florbal")
    expect(defaultCoverId("something-new")).toBe("roster")
    expect(defaultCoverId(undefined)).toBe("roster")
  })

  it("shows the chosen cover over the default, and ignores one it does not know", () => {
    expect(coverSrc("sachy", "florbal")).toBe(COVERS.sachy)
    expect(coverSrc(null, "florbal")).toBe(COVERS.florbal)
    expect(coverSrc("gone", "florbal")).toBe(COVERS.florbal)
  })

  it("shows a gold cover, but never offers it among the others", () => {
    expect(PREMIUM_COVER_IDS).toHaveLength(6)
    for (const id of PREMIUM_COVER_IDS) {
      expect(coverSrc(id, "florbal")).toBe(PREMIUM_COVERS[id])
      expect(COVER_IDS).not.toContain(id)
      expect(isPremiumCoverId(id)).toBe(true)
    }
    expect(isPremiumCoverId("sachy")).toBe(false)
  })

  it("shows the person's own picture as it is", () => {
    expect(coverSrc("data:image/webp;base64,AAAA", "florbal")).toBe("data:image/webp;base64,AAAA")
  })
})
