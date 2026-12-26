import { useFlippingText } from "@/components/hobbyhub/landing/useFlippingText"
import { cn } from "@/lib/utils"

type FlipDayProps = {
  /** The day to end on, e.g. "ve čtvrtek?". */
  day: string
  /** The days it turns through first; null until the day is really known. */
  intro: readonly string[] | null
}

/** The day in the landing page's title, turning over like a flip calendar. */
export function FlipDay({ day, intro }: FlipDayProps) {
  const { text, phase } = useFlippingText({ target: day, intro })

  return (
    <>
      {/* A screen reader gets the day itself, not the pages in between. */}
      <span className="sr-only">{day}</span>
      <span
        aria-hidden
        className={cn("flip", phase === "out" && "flip-out", phase === "in" && "flip-in")}
      >
        {text}
      </span>
    </>
  )
}
