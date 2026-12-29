import { PremiumMedal } from "@/components/hobbyhub/premium/PremiumBadge"

type NameMedalProps = {
  /** Undefined where the server does not say, e.g. to a visitor: no medal. */
  isPremium: boolean | undefined
  /** `dark` on the signal surface. */
  surface?: "light" | "dark"
}

/**
 * The premium medal after a name in a line of text that has no avatar: the
 * organizer on an event card and on the roster card. The space before it keeps
 * the name and its label apart for a screen reader too. `align-middle` centres it
 * on the small letters; the lift centres it on the whole name with its capitals.
 */
export function NameMedal({ isPremium, surface }: NameMedalProps) {
  if (!isPremium) return null

  return (
    <>
      {" "}
      <PremiumMedal
        size="sm"
        surface={surface}
        className="relative -top-[0.09em] align-middle"
      />
    </>
  )
}
