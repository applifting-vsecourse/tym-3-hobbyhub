type NumberedStepProps = {
  number: number
  title: string
  text: string
}

/** One of the organizer's three steps: its number in a ring, and what to do. */
export function NumberedStep({ number, title, text }: NumberedStepProps) {
  return (
    <li className="flex items-start gap-4">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-primary typo-label-lg text-highlight"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-col gap-1 pt-1.5">
        <h3 className="typo-card-title">{title}</h3>
        <p className="typo-body text-muted-foreground">{text}</p>
      </div>
    </li>
  )
}
