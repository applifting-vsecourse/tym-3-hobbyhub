/** Sizes of the premium medal and of the gold ring around an avatar (#303). */
export const MEDAL_SIZES = {
  sm: { medal: "size-4.5", crown: "size-2.5", ring: "ring-2 ring-offset-2" },
  md: { medal: "size-5.5", crown: "size-3", ring: "ring-2 ring-offset-2" },
  // The profile's avatar keeps its own 4 px ring of the page's colour, so the
  // gold one starts outside it.
  lg: { medal: "size-8", crown: "size-4.5", ring: "ring-3 ring-offset-4" },
} as const

export type MedalSize = keyof typeof MEDAL_SIZES
