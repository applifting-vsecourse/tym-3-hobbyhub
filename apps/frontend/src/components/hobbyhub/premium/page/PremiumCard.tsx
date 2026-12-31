import { Crown } from "lucide-react"

type PremiumCardProps = {
  /** The page's h1. */
  title: string
  /** How the membership stands: "Aktivní", "Zrušeno". Absent while it loads. */
  state?: string
  /** Whose membership it is, big like on a card. */
  name?: string
  /** The line at the bottom: until when, or what there is to know, and the price. */
  detail?: string
  price?: string
}

/**
 * Členská karta — the gold header of the page of HobbyHub Premium for a member.
 * Someone without premium gets `PremiumHero` in its place.
 */
export function PremiumCard({ title, state, name, detail, price }: PremiumCardProps) {
  return (
    <header className="flex min-h-48 flex-col justify-between gap-6 rounded-xl bg-premium-surface p-5 text-premium-surface-foreground">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3">
          <Crown
            aria-hidden
            className="size-8 shrink-0"
          />
          <h1 className="typo-h3">{title}</h1>
        </div>
        {state ? (
          <p className="rounded-full border border-current px-2.5 py-0.75 typo-small">{state}</p>
        ) : null}
      </div>
      {name ? (
        <div className="flex flex-col gap-2">
          <p className="typo-h1 break-words">{name}</p>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 typo-body">
            {detail ? <p>{detail}</p> : null}
            {price ? <p>{price}</p> : null}
          </div>
        </div>
      ) : null}
    </header>
  )
}
