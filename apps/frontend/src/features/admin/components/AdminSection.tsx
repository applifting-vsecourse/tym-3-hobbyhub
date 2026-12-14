import type { ReactNode } from "react"

/** #238: a section of a detail in the administration; no card, a heading. */
export function AdminSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="typo-h3 text-foreground">{title}</h2>
      {children}
    </section>
  )
}
