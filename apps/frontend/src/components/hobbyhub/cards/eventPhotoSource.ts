import { COVERS, isCoverId } from "@/components/hobbyhub/profile/profileCovers"

/**
 * What to put in `src` for the photo of an event: the app's cover when the
 * organiser picked one (stored as its id), their own picture (a data URL), or an
 * address of an older, seeded photo. Nothing when the event has no photo.
 */
export const eventPhotoSrc = (imageUrl: string | null | undefined): string | undefined => {
  if (!imageUrl) return undefined
  if (isCoverId(imageUrl)) return COVERS[imageUrl]
  // Anything else the server would take as an id (`foo`) is no picture: the
  // browser would load it as a relative address and draw a broken image.
  return /^(data:image\/|https?:\/\/)/.test(imageUrl) ? imageUrl : undefined
}

/** The photo as the event card takes it, or `undefined` for the icon band. */
export const eventPhotoOf = (
  imageUrl: string | null | undefined,
): { src: string; alt: string } | undefined => {
  const src = eventPhotoSrc(imageUrl)
  return src ? { src, alt: "" } : undefined
}

/**
 * Only what the server takes goes into a save: a cover's id or an own picture.
 * A seeded photo is an address; it is left out, so the event keeps it.
 */
export const isSendableEventPhoto = (imageUrl: string): boolean =>
  isCoverId(imageUrl) || imageUrl.startsWith("data:image/webp;base64,")
