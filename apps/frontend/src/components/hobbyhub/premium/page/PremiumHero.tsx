import type { ReactNode } from "react"
import { Crown } from "lucide-react"

type PremiumHeroProps = {
  /** The way back on a phone, a round `BackLink`. */
  back?: ReactNode
  /** What is on offer, above the title: "HobbyHub Premium". */
  label: string
  /** The page's h1: what the person gets, not who they are. */
  title: string
  text: string
  /** The way to the payment, a `GoldSurfaceButton`. */
  action: ReactNode
  /** Beside the button, what makes the decision easier: "Zrušíte kdykoli". */
  note: string
  /** A piece of the app as a picture, standing on the page under the gold. */
  preview: ReactNode
}

/**
 * Zlatý úvod — how the page of HobbyHub Premium opens for someone without it:
 * a band of gold across the window with the promise, the button and a picture
 * of the app. A member gets `PremiumCard` in its place, never both.
 */
export function PremiumHero({ back, label, title, text, action, note, preview }: PremiumHeroProps) {
  return (
    <header className="bg-premium-surface text-premium-surface-foreground">
      <div className="mx-auto w-full max-w-column-6xl px-page pt-6 lg:pt-10">
        {back ? (
          // The kit's outline button takes the page's colours, which the gold
          // does not follow in the dark theme.
          <div className="[&_a]:border-current [&_a]:text-current">{back}</div>
        ) : null}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-end lg:gap-14">
          <div className="flex flex-col items-start gap-4 lg:pb-14">
            <p className="flex items-center gap-3 typo-h3">
              <Crown
                aria-hidden
                className="size-8 shrink-0"
              />
              {label}
            </p>
            <h1 className="typo-h1 text-balance md:typo-display">{title}</h1>
            <p className="max-w-prose typo-body-lg">{text}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
              {action}
              <p className="typo-body">{note}</p>
            </div>
          </div>
          <div
            aria-hidden
            inert
            className="mx-auto w-full max-w-lg rounded-t-xl bg-background p-4 text-foreground md:p-5"
          >
            {preview}
          </div>
        </div>
      </div>
    </header>
  )
}
