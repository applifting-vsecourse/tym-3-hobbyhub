import { useId, type ReactNode } from "react"

type PremiumIntroBubbleProps = {
  title: string
  text: string
  /** The button that closes it for good. */
  action: ReactNode
}

/**
 * Bublina prvního setkání — tells a member once what premium has just unlocked,
 * right under it, with its tip pointing up. It sits in the page and moves what
 * is below; nothing floats and nothing is covered.
 */
export function PremiumIntroBubble({ title, text, action }: PremiumIntroBubbleProps) {
  const titleId = useId()

  return (
    <div
      role="note"
      aria-labelledby={titleId}
      className="relative mt-1 flex max-w-md flex-col items-start gap-2 rounded-lg border-2 border-premium bg-card p-4 text-card-foreground"
    >
      <span
        aria-hidden
        className="absolute -top-2 left-7 size-3.5 rotate-45 border-t-2 border-l-2 border-premium bg-card"
      />
      <p
        id={titleId}
        className="typo-title text-foreground"
      >
        {title}
      </p>
      <p className="typo-body text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}
