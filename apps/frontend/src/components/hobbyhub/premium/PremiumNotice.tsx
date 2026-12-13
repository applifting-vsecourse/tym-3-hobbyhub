import type { ReactNode } from "react"
import { Crown, X } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

type PremiumNoticeProps = {
  title: string
  text: string
  /** A quiet way in, e.g. a link-styled button that opens the offer. */
  action: ReactNode
  /** Closes it; the page decides for how long. */
  onDismiss: () => void
  /** The accessible name of the close button, e.g. "Skrýt na týden". */
  dismissLabel: string
  isDismissing?: boolean
}

/**
 * Upozornění premium (#303): the kit's alert with the gold crown, a quiet
 * offer of a premium feature right where it would help. Not a popup and not a
 * card: it waits on the page until it is used or closed.
 */
export function PremiumNotice({
  title,
  text,
  action,
  onDismiss,
  dismissLabel,
  isDismissing = false,
}: PremiumNoticeProps) {
  return (
    // A quiet offer, not an alarm: screen readers find it, but it does not
    // interrupt them as it appears.
    <Alert
      role="note"
      className="relative pr-12 [&>svg]:text-premium"
    >
      <Crown aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <p>{text}</p>
        {action}
      </AlertDescription>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-1 right-1"
        aria-label={dismissLabel}
        disabled={isDismissing}
        onClick={onDismiss}
      >
        <X aria-hidden />
      </Button>
    </Alert>
  )
}
