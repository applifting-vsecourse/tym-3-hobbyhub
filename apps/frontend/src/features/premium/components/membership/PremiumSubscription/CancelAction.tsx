import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { CancelConsequences } from "@/features/premium/components/membership/PremiumSubscription/CancelConsequences"
import {
  NO_CANCEL_FACTS,
  type CancelFacts,
} from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"
import { useCancelSubscription } from "@/features/premium/hooks/usePremium"

type CancelActionProps = {
  /** The last day of the paid period in words: "30. ledna 2027". */
  end: string
  endsAt: Date | null
  /** What the window says about this very member. */
  facts?: CancelFacts
}

/**
 * Cancels the renewals after saying what ends and what stays (ADR-0057). Not
 * destructive: it can be taken back until the period ends. Both buttons look the
 * same, and leaving takes one click: the window informs, it does not hold.
 */
export function CancelAction({ end, endsAt, facts = NO_CANCEL_FACTS }: CancelActionProps) {
  const { t, i18n } = useTranslation()
  const day = endsAt
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { day: "numeric", month: "long" }).format(
        endsAt,
      )
    : end
  const [isOpen, setIsOpen] = useState(false)
  const cancel = useCancelSubscription()
  const changeOpen = (isNowOpen: boolean) => {
    setIsOpen(isNowOpen)
    // A cancellation on its way goes on without the window; if it fails, the
    // window says so when it opens again.
    if (!isNowOpen && !cancel.isPending) cancel.reset()
  }

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={changeOpen}
      trigger={
        <Button
          type="button"
          variant="outline"
        >
          {t("premium.active.cancel")}
        </Button>
      }
      title={t("premium.cancelSheet.title")}
      description={t("premium.cancelSheet.description", { date: end })}
      footer={
        <div className="flex w-full flex-col gap-2 md:grid md:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(undefined, { onSuccess: () => setIsOpen(false) })}
          >
            {cancel.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("premium.cancelSheet.confirm")}
          </Button>
          <Button
            type="button"
            variant="outline"
            // Too late to keep it once the cancellation is on its way.
            disabled={cancel.isPending}
            onClick={() => changeOpen(false)}
          >
            {t("premium.cancelSheet.keep")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {cancel.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{t("premium.cancelSheet.failed")}</AlertDescription>
          </Alert>
        ) : null}
        <CancelConsequences
          day={day}
          facts={facts}
        />
      </div>
    </ResponsiveSheet>
  )
}
