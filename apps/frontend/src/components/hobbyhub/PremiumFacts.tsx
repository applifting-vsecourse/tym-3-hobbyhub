import type { LucideIcon } from "lucide-react"

/** What a premium feature does, point by point, each with a gold icon. */
export function PremiumFacts({ facts }: { facts: { icon: LucideIcon; text: string }[] }) {
  return (
    <ul className="flex flex-col gap-3 typo-body text-foreground">
      {facts.map(({ icon: Icon, text }) => (
        <li
          key={text}
          className="flex items-start gap-3"
        >
          <Icon
            aria-hidden
            className="size-5 shrink-0 text-premium"
          />
          {text}
        </li>
      ))}
    </ul>
  )
}
