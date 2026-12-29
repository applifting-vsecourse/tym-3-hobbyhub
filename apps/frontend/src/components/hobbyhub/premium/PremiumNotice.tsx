import type { ReactNode } from "react"
import { Crown, X } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type PremiumNoticeProps = {
  title: string
  text: string
  /** The way to premium, and next to it another way out when there is one. */
  action: ReactNode
  /**
   * Closes it; the page decides for how long, and the label says so
   * ("Skrýt na týden"). Without it the notice stays while its reason does.
   */
  dismiss?: { label: string; onDismiss: () => void; isPending?: boolean }
  /** It answers what the person just did, so a screen reader says it at once. */
  isReply?: boolean
}

/**
 * Upozornění premium: the kit's alert with the gold crown, a quiet
 * offer of a premium feature right where it would help, or the reply to
 * something premium would allow. Not a popup and not a card: it waits on the
 * page until it is used or closed.
 */
export function PremiumNotice({
  title,
  text,
  action,
  dismiss,
  isReply = false,
}: PremiumNoticeProps) {
  return (
    // An offer is no alarm: screen readers find it, but it does not interrupt
    // them as it appears.
    <Alert
      role={isReply ? "alert" : "note"}
      className={cn("relative [&>svg]:text-premium", dismiss && "pr-12")}
    >
      <Crown aria-hidden />
      {/* Names of events and groups are long; the title wraps instead of being cut. */}
      <AlertTitle className="line-clamp-none break-words">{title}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <p>{text}</p>
        {action}
      </AlertDescription>
      {dismiss ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1 right-1"
          aria-label={dismiss.label}
          disabled={dismiss.isPending}
          onClick={dismiss.onDismiss}
        >
          <X aria-hidden />
        </Button>
      ) : null}
    </Alert>
  )
}
