import { describe, expect, it } from "vitest"

import {
  eventPhotoOf,
  eventPhotoSrc,
  isSendableEventPhoto,
} from "@/components/hobbyhub/cards/eventPhotoSource"
import { COVERS } from "@/components/hobbyhub/profile/profileCovers"

describe("eventPhotoSrc", () => {
  it("is the app's picture for a cover id", () => {
    expect(eventPhotoSrc("florbal")).toBe(COVERS.florbal)
  })

  it("passes an own picture and an older address through", () => {
    expect(eventPhotoSrc("data:image/webp;base64,UklGRg==")).toBe("data:image/webp;base64,UklGRg==")
    expect(eventPhotoSrc("https://example.com/a.jpg")).toBe("https://example.com/a.jpg")
  })

  it("is nothing for a slug that is no cover, so no broken image is drawn", () => {
    expect(eventPhotoSrc("foo")).toBeUndefined()
    expect(eventPhotoOf("foo")).toBeUndefined()
  })

  it("is nothing without a photo", () => {
    expect(eventPhotoSrc(null)).toBeUndefined()
    expect(eventPhotoOf(null)).toBeUndefined()
    expect(eventPhotoOf("volejbal")).toEqual({ src: COVERS.volejbal, alt: "" })
  })
})

describe("isSendableEventPhoto", () => {
  it("takes a cover id and an own WebP picture, not an address", () => {
    expect(isSendableEventPhoto("florbal")).toBe(true)
    expect(isSendableEventPhoto("data:image/webp;base64,UklGRg==")).toBe(true)
    expect(isSendableEventPhoto("https://example.com/a.jpg")).toBe(false)
  })
})
