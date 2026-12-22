import type { ReactNode } from "react"

type HostInvitationProps = {
  /** The day it is about, e.g. "Pátek 18. prosince". */
  day: string
  title: string
  text: string
  /** The way to a new event on that day. */
  action: ReactNode
}

/** An empty place in the week, waiting for the visitor to host an event. */
export function HostInvitation({ day, title, text, action }: HostInvitationProps) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-input p-6 md:gap-5 md:p-10">
      <p className="typo-note text-muted-foreground">{day}</p>
      <h2 className="typo-invite text-pretty">{title}</h2>
      <p className="typo-text text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}
