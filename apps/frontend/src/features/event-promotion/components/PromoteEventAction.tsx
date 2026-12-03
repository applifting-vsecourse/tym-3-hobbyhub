import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { BadgeCheck, Bell, Clock, Heart, Loader2, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumAllowance } from "@/components/hobbyhub/PremiumAllowance"
import { PremiumButton } from "@/components/hobbyhub/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import { usePromoteEvent } from "@/features/event-promotion/hooks/usePromoteEvent"

/** An e-mail may wait in the queue this long when the day's limit is used up. */
const LATE_EMAIL_MS = 24 * 60 * 60 * 1000

type PromoteEventActionProps = {
  event: { id: string; startAt: Date; isPromoted: boolean }
  userId: string
  /** What the button sits on: the page, or the dark roster surface. */
  surface?: "light" | "dark"
  /** The event now says it is promoted; the page refreshes it. */
  onPromoted?: () => void
  /** Injectable so "soon" is stable in tests. */
  now?: Date
}

/**
 * #300, ADR-0034: "Propagovat akci" among the organizer's tools, and the sheet
 * that says how many people it reaches and how many promotions are left before
 * it is confirmed. The page shows it only to the main organizer with premium;
 * the server checks both again.
 */
export function PromoteEventAction({
  event,
  userId,
  surface,
  onPromoted,
  now = new Date(),
}: PromoteEventActionProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const stateQuery = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isOpen,
  })
  const promote = usePromoteEvent(event.id, userId)
  const state = stateQuery.data
  const canPromote = state?.violations.length === 0

  const handlePromote = () =>
    promote.mutate(undefined, {
      onSuccess: () => {
        toast.success(t("eventPromotion.done"))
        onPromoted?.()
      },
    })

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => {
          promote.reset()
          setIsOpen(true)
        }}
      >
        {t(event.isPromoted ? "eventPromotion.openPromoted" : "eventPromotion.open")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t("eventPromotion.title")}
        premium={state ? reachOf(t, state) : {}}
        footer={
          canPromote ? (
            <Button
              type="button"
              className="w-full"
              disabled={promote.isPending}
              onClick={handlePromote}
            >
              {promote.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventPromotion.submit")}
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {promote.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{t("eventPromotion.failed")}</AlertDescription>
            </Alert>
          ) : null}
          {state ? (
            <PromotionState
              state={state}
              isSoon={event.startAt.getTime() - now.getTime() < LATE_EMAIL_MS}
            />
          ) : stateQuery.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-3">
                {t("eventPromotion.loadError")}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-md:h-11"
                  onClick={() => void stateQuery.refetch()}
                >
                  {t("eventPromotion.retry")}
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex justify-center py-4">
              <Loader
                variant="seats"
                label={t("eventPromotion.loading")}
              />
            </div>
          )}
        </div>
      </ResponsiveSheet>
    </>
  )
}

/**
 * The big fact of the gold header: whom the promotion will reach, or did.
 * Nothing when the event cannot be promoted: the reason below says it all.
 */
function reachOf(t: TFunction, state: EventPromotionState): { figure?: string; text?: string } {
  const { recipients, promotedAt, violations } = state
  if (!promotedAt && violations.length > 0) return {}
  return {
    figure:
      recipients.size === "COUNTED" ? String(recipients.count) : t("eventPromotion.fewerThanFive"),
    text: t(promotedAt ? "eventPromotion.reached" : "eventPromotion.willReach"),
  }
}

const FACTS: { icon: LucideIcon; key: "who" | "how" | "label" }[] = [
  { icon: Heart, key: "who" },
  { icon: Bell, key: "how" },
  { icon: BadgeCheck, key: "label" },
]

function PromotionState({ state, isSoon }: { state: EventPromotionState; isSoon: boolean }) {
  const { t, i18n } = useTranslation()
  const { promotedAt, violations } = state
  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(date)
  const allowance = (
    <div className="border-t border-border pt-4">
      <PremiumAllowance
        remaining={state.remaining}
        limit={state.limit}
        label={t("eventPromotion.remaining", {
          count: state.remaining,
          limit: state.limit,
          date: formatDate(state.periodEndsAt),
        })}
      />
    </div>
  )

  if (promotedAt) {
    return (
      <>
        <p className="typo-body text-foreground">
          {t("eventPromotion.promotedOn", { date: formatDate(promotedAt) })}
        </p>
        {allowance}
      </>
    )
  }

  if (violations.length > 0) {
    return (
      <>
        <ul className="flex flex-col gap-2 typo-body text-foreground">
          {violations.map((violation) => (
            <li key={violation}>
              {t(`eventPromotion.violations.${violation}`, {
                date: formatDate(state.periodEndsAt),
              })}
            </li>
          ))}
        </ul>
        {allowance}
      </>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-3 typo-body text-foreground">
        {FACTS.map(({ icon: Icon, key }) => (
          <li
            key={key}
            className="flex items-start gap-3"
          >
            <Icon
              aria-hidden
              className="size-5 shrink-0 text-premium"
            />
            {t(`eventPromotion.facts.${key}`)}
          </li>
        ))}
      </ul>
      {isSoon ? (
        <Alert>
          <Clock aria-hidden />
          <AlertDescription>{t("eventPromotion.soon")}</AlertDescription>
        </Alert>
      ) : null}
      {allowance}
      <p className="typo-small text-muted-foreground">{t("eventPromotion.once")}</p>
    </>
  )
}
