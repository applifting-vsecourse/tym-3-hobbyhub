import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { GoldSurfaceButton } from "@/components/hobbyhub/premium/page/GoldSurfaceButton"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { useStartCheckout } from "@/features/premium/hooks/usePremium"

type BuyButtonProps = {
  label: string
  /** `gold` on `PremiumHero`, which has a button of its own. */
  surface?: "page" | "gold"
  /** In the footer of a sheet. */
  isFullWidth?: boolean
}

export function BuyButton({ label, surface = "page", isFullWidth = false }: BuyButtonProps) {
  const { t } = useTranslation()
  const checkout = useStartCheckout()
  // Stays pending while the browser leaves for the gateway.
  const isLeaving = checkout.isPending || checkout.isSuccess
  const isOnGold = surface === "gold"
  const SurfaceButton = isOnGold ? GoldSurfaceButton : Button

  return (
    <div className={cn("flex flex-col gap-2", !isFullWidth && "items-start")}>
      <SurfaceButton
        type="button"
        disabled={isLeaving}
        onClick={() => checkout.mutate()}
      >
        {isLeaving ? <Loader2 className="size-4 animate-spin" /> : null}
        {label}
      </SurfaceButton>
      {checkout.isError ? (
        <p
          role="alert"
          // The red of errors cannot be read on the gold.
          className={cn("typo-small", !isOnGold && "text-destructive")}
        >
          {t("premium.offer.startFailed")}
        </p>
      ) : null}
    </div>
  )
}
