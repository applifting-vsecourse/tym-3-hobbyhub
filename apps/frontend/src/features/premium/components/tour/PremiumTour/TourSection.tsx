import { useId, type ReactNode } from "react"

type TourSectionProps = {
  title: string
  /** The `TourBenefit`s, laid out by their sizes. */
  children: ReactNode
  /** One more thing worth a sentence, not a picture. */
  note?: string
}

/** The benefits for one kind of person: who looks for a game, or who runs one. */
export function TourSection({ title, children, note }: TourSectionProps) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-6 md:gap-8"
    >
      <h2
        id={headingId}
        className="typo-h2 text-foreground md:typo-h1"
      >
        {title}
      </h2>
      <div className="grid gap-12 md:grid-cols-2 md:gap-x-8 lg:grid-cols-12">{children}</div>
      {note ? <p className="typo-body-lg text-muted-foreground">{note}</p> : null}
    </section>
  )
}
