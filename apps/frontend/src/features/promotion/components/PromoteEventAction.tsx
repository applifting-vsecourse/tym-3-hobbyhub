import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import {
  promotionOverviewQueryOptions,
  PromotionRefusedError,
} from "@/features/promotion/api/promotionRequests"
import type { PromotionAllowance } from "@/features/promotion/api/promotionSchemas"
import { usePromoteEvent } from "@/features/promotion/hooks/usePromoteEvent"

type PromoteEventActionProps = {
  readonly eventId: string
  /** Topped already: the action only says so. */
  readonly isPromoted: boolean
  /** The signed-in main organizer; the page shows the action to nobody else. */
  readonly userId: string
  /** Opens the sheet once as the page opens: right after the event was created. */
  readonly isOffered?: boolean
  /** Called once the offer was shown, to drop it from the address. */
  readonly onOfferShown?: () => void
  /** On the dark roster surface of the detail (#224) the outline and text turn light. */
  readonly surface?: "default" | "dark"
}

/**
 * #298, ADR-0034: "Topovat" for the main organizer of an event the public list
 * can show. With premium it asks first and says what is left of the month;
 * without, it explains that topping comes with premium and leads there. With
 * every promotion of the month spent, it says when the next one comes.
 */
export function PromoteEventAction({
  eventId,
  isPromoted,
  userId,
  isOffered = false,
  onOfferShown,
  surface = "default",
}: PromoteEventActionProps) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const overview = useQuery(promotionOverviewQueryOptions(userId))
  const promote = usePromoteEvent(eventId)
  const allowance = overview.data?.allowance
  const isSpent = allowance !== undefined && allowance !== null && allowance.remaining <= 0
  const isOnDark = surface === "dark"

  // Right after creating the event: offer it once the allowance is known,
  // unless there is nothing to offer, then let the page drop the offer.
  const [isOfferHandled, setIsOfferHandled] = useState(false)
  if (isOffered && !isOfferHandled && !overview.isPending) {
    setIsOfferHandled(true)
    if (!isPromoted && !isSpent) setIsOpen(true)
  }
  useEffect(() => {
    if (isOfferHandled && isOffered) onOfferShown?.()
  }, [isOfferHandled, isOffered, onOfferShown])

  if (isPromoted) {
    return (
      <p className={cn("typo-small", isOnDark ? "text-signal-soft" : "text-muted-foreground")}>
        {t("promotion.action.promoted")}
      </p>
    )
  }

  const renewsOn = (value: Date) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(value)

  const handlePromote = async () => {
    await promote.mutateAsync()
    setIsOpen(false)
    toast.success(t("promotion.action.done"))
  }

  return (
    // A row of its own under the organizer's other actions.
    <div className="flex w-full flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={isSpent}
        className={
          isOnDark
            ? "w-full border-signal-soft/40 text-signal-foreground hover:bg-signal-soft/15 hover:text-signal-foreground"
            : "self-start"
        }
        onClick={() => {
          promote.reset()
          setIsOpen(true)
        }}
      >
        {t("promotion.action.open")}
      </Button>
      {isSpent && allowance ? (
        <p className={cn("typo-small", isOnDark ? "text-signal-soft" : "text-muted-foreground")}>
          {t("promotion.action.spent", { date: renewsOn(allowance.renewsAt) })}
        </p>
      ) : null}
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={allowance === null ? t("promotion.sheet.premiumTitle") : t("promotion.sheet.title")}
        description={t("promotion.sheet.description")}
        footer={
          overview.isPending || overview.isError ? null : (
            <PromoteSheetFooter
              allowance={allowance ?? null}
              isSubmitting={promote.isPending}
              onPromote={() => void handlePromote().catch(() => undefined)}
              onBack={() => setIsOpen(false)}
            />
          )
        }
      >
        {overview.isPending ? (
          <Loader
            variant="dice"
            label={t("promotion.sheet.loading")}
          />
        ) : overview.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{t("promotion.sheet.loadError")}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => void overview.refetch()}
              >
                {t("promotion.sheet.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-col gap-4">
            {promote.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {promote.error instanceof PromotionRefusedError
                    ? t(`promotion.refused.${promote.error.violations[0]}`)
                    : t("promotion.sheet.failed")}
                </AlertDescription>
              </Alert>
            ) : null}
            <p className="typo-body text-foreground">
              {allowance
                ? t("promotion.sheet.remaining", {
                    count: allowance.remaining,
                    limit: allowance.limit,
                  })
                : t("promotion.sheet.premiumText")}
            </p>
          </div>
        )}
      </ResponsiveSheet>
    </div>
  )
}

type PromoteSheetFooterProps = {
  readonly allowance: PromotionAllowance | null
  readonly isSubmitting: boolean
  readonly onPromote: () => void
  readonly onBack: () => void
}

function PromoteSheetFooter({
  allowance,
  isSubmitting,
  onPromote,
  onBack,
}: PromoteSheetFooterProps) {
  const { t } = useTranslation()
  return (
    <>
      {allowance ? (
        <Button
          type="button"
          className="w-full"
          disabled={isSubmitting}
          onClick={onPromote}
        >
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("promotion.sheet.submit")}
        </Button>
      ) : (
        <Button
          asChild
          className="w-full"
        >
          <Link to={ROUTES.premium}>{t("promotion.sheet.toPremium")}</Link>
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={onBack}
      >
        {t("promotion.sheet.back")}
      </Button>
    </>
  )
}
