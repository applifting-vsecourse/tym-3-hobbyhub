import type { EventFact } from "@/features/event/components/EventDetail/eventDetailFacts"

/** The practical facts under the description, label beside value. */
export function EventFacts({ facts }: { readonly facts: EventFact[] }) {
  if (facts.length === 0) return null

  return (
    <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-border pt-4 typo-body">
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="col-span-2 grid grid-cols-subgrid"
        >
          <dt className="typo-label text-foreground">{label}</dt>
          <dd className="break-words whitespace-pre-line text-muted-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
