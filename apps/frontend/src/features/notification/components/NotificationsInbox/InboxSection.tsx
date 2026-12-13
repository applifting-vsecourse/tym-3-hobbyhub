import { useId, type ReactNode } from "react"

export function InboxSection({
  title,
  badge,
  children,
}: {
  title: string
  badge?: ReactNode
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
    >
      <h2
        id={headingId}
        className="flex items-center gap-2 px-3 typo-h3 text-foreground"
      >
        {title}
        {/* Keeps the title and the count apart in the heading's name. */}
        {badge ? <> {badge}</> : null}
      </h2>
      {children}
    </section>
  )
}
