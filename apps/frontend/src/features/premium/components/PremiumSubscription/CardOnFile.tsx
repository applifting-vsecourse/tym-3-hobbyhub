import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { useStartCardChange } from "@/features/premium/hooks/usePremium"

// The card the renewals are charged to, and the way to another one.
export function CardOnFile({ last4 }: { last4: string | null }) {
  const { t } = useTranslation()
  const change = useStartCardChange()
  // Stays pending while the browser leaves for the gateway.
  const isLeaving = change.isPending || change.isSuccess

  return (
    <div className="flex w-full flex-col items-start gap-3 border-t border-border pt-4">
      {last4 ? (
        <p className="typo-body text-muted-foreground">{t("premium.card.current", { last4 })}</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        disabled={isLeaving}
        onClick={() => change.mutate()}
      >
        {isLeaving ? <Loader2 className="size-4 animate-spin" /> : null}
        {t("premium.card.change")}
      </Button>
      {change.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("premium.card.startFailed")}
        </p>
      ) : null}
    </div>
  )
}
