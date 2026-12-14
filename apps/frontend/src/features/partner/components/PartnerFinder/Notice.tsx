import type { ReactNode } from "react"

/** A state without cards: what it means and the one thing to do about it. */
export function Notice({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action?: ReactNode
}) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-center">
      <h2 className="typo-h3 text-foreground">{title}</h2>
      <p className="max-w-prose typo-body text-muted-foreground">{text}</p>
      {action}
    </section>
  )
}
