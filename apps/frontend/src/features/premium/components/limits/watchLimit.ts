import type { TFunction } from "i18next"

export type WatchLimitProps = {
  /** The events the person watches already, at least one. */
  watched: { id: string; title: string }[]
  /** Watch the new event in place of this one. */
  onSwap: (insteadOf: string) => void
}

/** What the limit of watched events says, on the event and in the list alike. */
export const watchLimitTexts = (t: TFunction, watched: WatchLimitProps["watched"]) => ({
  title: t("premium.limits.watch.title", { count: watched.length, title: watched[0]?.title }),
  text: t(watched.length > 1 ? "premium.limits.watch.textMany" : "premium.limits.watch.text"),
})
