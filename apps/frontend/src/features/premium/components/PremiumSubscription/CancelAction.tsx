import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { useCancelSubscription } from "@/features/premium/hooks/usePremium"

// Not destructive: the cancellation can be taken back until the period ends.
export function CancelAction({ end }: { end: string }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const cancel = useCancelSubscription()

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={(isNowOpen) => {
        setIsOpen(isNowOpen)
        if (!isNowOpen) cancel.reset()
      }}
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
        <Button
          type="button"
          className="w-full md:w-auto"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(undefined, { onSuccess: () => setIsOpen(false) })}
        >
          {cancel.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("premium.cancelSheet.confirm")}
        </Button>
      }
    >
      {cancel.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("premium.cancelSheet.failed")}</AlertDescription>
        </Alert>
      ) : null}
    </ResponsiveSheet>
  )
}
