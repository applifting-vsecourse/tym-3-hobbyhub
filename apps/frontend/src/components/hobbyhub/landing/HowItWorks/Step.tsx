import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type StepProps = {
  number: number
  title: string
  text: string
  /** Decorative: the text says it all. */
  picture: ReactNode
  /** The last step is filled in and nothing leads on from it. */
  isLast: boolean
}

/** One step of "Jak to funguje", on the dashed line down to the next. */
export function Step({ number, title, text, picture, isLast }: StepProps) {
  return (
    <li className="flex gap-5">
      <div
        aria-hidden
        className="flex flex-col items-center"
      >
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-primary typo-action",
            isLast ? "bg-primary text-primary-foreground" : "text-highlight",
          )}
        >
          {number}
        </span>
        {isLast ? null : (
          <span className="min-h-3 grow border-l-2 border-dashed border-hairline-strong" />
        )}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-1.5", !isLast && "pb-7")}>
        <h3 className="typo-card-title">{title}</h3>
        <p className="typo-body text-muted-foreground">{text}</p>
        <div
          aria-hidden
          className="flex flex-wrap items-center gap-1.5 pt-1.5"
        >
          {picture}
        </div>
      </div>
    </li>
  )
}
