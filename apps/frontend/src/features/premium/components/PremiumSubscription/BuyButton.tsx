import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { useStartCheckout } from "@/features/premium/hooks/usePremium"

export function BuyButton({ label }: { label: string }) {
  const { t } = useTranslation()
  const checkout = useStartCheckout()
  // Stays pending while the browser leaves for the gateway.
  const isLeaving = checkout.isPending || checkout.isSuccess

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        disabled={isLeaving}
        onClick={() => checkout.mutate()}
      >
        {isLeaving ? <Loader2 className="size-4 animate-spin" /> : null}
        {label}
      </Button>
      {checkout.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("premium.offer.startFailed")}
        </p>
      ) : null}
    </div>
  )
}
