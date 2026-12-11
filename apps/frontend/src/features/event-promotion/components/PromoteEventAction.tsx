import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { BadgeCheck, Bell, Clock, Heart, Info, Loader2, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumAllowance } from "@/components/hobbyhub/premium/PremiumAllowance"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type {
  EventPromotionState,
  PromotionViolation,
} from "@/features/event-promotion/api/eventPromotionSchemas"
import { usePromoteEvent } from "@/features/event-promotion/hooks/usePromoteEvent"
import { useStartPromotionCheckout } from "@/features/event-promotion/hooks/useStartPromotionCheckout"

/** An e-mail may wait in the queue this long when the day's limit is used up. */
const LATE_EMAIL_MS = 24 * 60 * 60 * 1000

type PromoteEventActionProps = {
  event: { id: string; title: string; startAt: Date; isPromoted: boolean }
  userId: string
  /** What the button sits on: the page, or the dark roster surface. */
  surface?: "light" | "dark"
  /** The event now says it is promoted; the page refreshes it. */
  onPromoted?: () => void
  /** Injectable so "soon" is stable in tests. */
  now?: Date
  /** #303: open at once, for someone who just paid for premium to promote. */
  isInitiallyOpen?: boolean
}

/** #334: the two steps of buying one more promotion, once the month's are used. */
type PaidStep = "offer" | "summary"

/**
 * #300, ADR-0034: "Propagovat akci" among the organizer's tools, and the sheet
 * that says how many people it reaches and how many promotions are left before
 * it is confirmed. The page shows it only to the main organizer with premium;
 * the server checks both again. #334, ADR-0043: once the month's are used,
 * the sheet offers one more for a price, then sums the payment up before it
 * leaves for the gateway.
 */
export function PromoteEventAction({
  event,
  userId,
  surface,
  onPromoted,
  now = new Date(),
  isInitiallyOpen = false,
}: PromoteEventActionProps) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  const [paidStep, setPaidStep] = useState<PaidStep>("offer")
  const stateQuery = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isOpen,
  })
  const promote = usePromoteEvent(event.id, userId)
  const checkout = useStartPromotionCheckout(event.id)
  const state = stateQuery.data
  const canPromote = state?.violations.length === 0
  // The included ones are used, and one more can be bought for this event.
  const isPaidOffer =
    state !== undefined &&
    !canPromote &&
    state.promotedAt === null &&
    state.paid.violations.length === 0
  const isSummary = isPaidOffer && paidStep === "summary"
  const price = state
    ? formatMoney(state.paid.price.amount, state.paid.price.currency, i18n.resolvedLanguage)
    : ""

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
          checkout.reset()
          setPaidStep("offer")
          setIsOpen(true)
        }}
      >
        {t(event.isPromoted ? "eventPromotion.openPromoted" : "eventPromotion.open")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t(isSummary ? "eventPromotion.paid.summary.title" : "eventPromotion.title")}
        premium={
          !state
            ? {}
            : isSummary
              ? { figure: price, text: t("eventPromotion.paid.summary.figureText") }
              : isPaidOffer
                ? { figure: reachFigure(t, state), text: t("eventPromotion.paid.willReach") }
                : reachOf(t, state)
        }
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
          ) : isSummary ? (
            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                className="w-full"
                // Stays busy while the browser leaves for the gateway.
                disabled={checkout.isPending || checkout.isSuccess}
                onClick={() => checkout.mutate()}
              >
                {checkout.isPending || checkout.isSuccess ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {t("eventPromotion.paid.summary.submit", { price })}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  checkout.reset()
                  setPaidStep("offer")
                }}
              >
                {t("eventPromotion.paid.back")}
              </Button>
            </div>
          ) : isPaidOffer ? (
            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => setPaidStep("summary")}
              >
                {t("eventPromotion.paid.continue")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setIsOpen(false)}
              >
                {t("eventPromotion.paid.wait")}
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {promote.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{t("eventPromotion.failed")}</AlertDescription>
            </Alert>
          ) : null}
          {checkout.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{t("eventPromotion.paid.failed")}</AlertDescription>
            </Alert>
          ) : null}
          {state ? (
            isSummary ? (
              <PaidSummary
                event={event}
                state={state}
              />
            ) : isPaidOffer ? (
              <PaidOffer
                state={state}
                price={price}
              />
            ) : (
              <PromotionState
                state={state}
                isSoon={event.startAt.getTime() - now.getTime() < LATE_EMAIL_MS}
              />
            )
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

/** Whom the promotion reaches, as the organizer may know it. */
function reachFigure(t: TFunction, state: EventPromotionState): string {
  return state.recipients.size === "COUNTED"
    ? String(state.recipients.count)
    : t("eventPromotion.fewerThanFive")
}

/**
 * The big fact of the gold header: whom the promotion will reach, or did.
 * Nothing when the event cannot be promoted: the reason below says it all.
 */
function reachOf(t: TFunction, state: EventPromotionState): { figure?: string; text?: string } {
  const { promotedAt, violations } = state
  if (!promotedAt && violations.length > 0) return {}
  return {
    figure: reachFigure(t, state),
    text: t(promotedAt ? "eventPromotion.reached" : "eventPromotion.willReach"),
  }
}

const formatLongDate = (language: string | undefined, date: Date) =>
  new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(date)

/**
 * #334, step 1: the included promotions are used up, and here is one more.
 * The limit of paid ones is not the point here; the summary mentions it.
 */
function PaidOffer({ state, price }: { state: EventPromotionState; price: string }) {
  const { t, i18n } = useTranslation()
  return (
    <>
      <PremiumAllowance
        remaining={state.remaining}
        limit={state.limit}
        label={t("eventPromotion.paid.used", {
          date: formatLongDate(i18n.resolvedLanguage, state.periodEndsAt),
        })}
      />
      <div className="flex flex-col gap-1 border-t border-border pt-4">
        <h3 className="typo-title text-foreground">{t("eventPromotion.paid.teaserTitle")}</h3>
        <p className="typo-body text-foreground">
          {t("eventPromotion.paid.teaserText", { price })}
        </p>
      </div>
    </>
  )
}

/** #334, step 2: what is paid for, before leaving for the gateway. */
function PaidSummary({
  event,
  state,
}: {
  event: PromoteEventActionProps["event"]
  state: EventPromotionState
}) {
  const { t, i18n } = useTranslation()
  const when = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(event.startAt)
  const { recipients } = state
  const rows = [
    { term: t("eventPromotion.paid.summary.event"), value: `${event.title}, ${when}` },
    {
      term: t("eventPromotion.paid.summary.reach"),
      value:
        recipients.size === "COUNTED"
          ? t("eventPromotion.paid.summary.reachCounted", { count: recipients.count })
          : t("eventPromotion.paid.summary.reachFew"),
    },
    {
      term: t("eventPromotion.paid.summary.label"),
      value: t("eventPromotion.paid.summary.labelValue"),
    },
  ]

  return (
    <>
      <dl className="flex flex-col divide-y divide-border">
        {rows.map(({ term, value }) => (
          <div
            key={term}
            className="flex justify-between gap-4 py-3"
          >
            <dt className="typo-body text-muted-foreground">{term}</dt>
            <dd className="text-right typo-body text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <Alert>
        <Info aria-hidden />
        <AlertDescription>{t("eventPromotion.paid.summary.refund")}</AlertDescription>
      </Alert>
      <p className="typo-small text-muted-foreground">
        {t("eventPromotion.paid.summary.cap", {
          count: state.paid.remaining,
          limit: state.paid.limit,
        })}
      </p>
    </>
  )
}

const FACTS: { icon: LucideIcon; key: "who" | "how" | "label" }[] = [
  { icon: Heart, key: "who" },
  { icon: Bell, key: "how" },
  { icon: BadgeCheck, key: "label" },
]

/**
 * #334: with the included promotions used, the reason says whether paying
 * would help: not when the paid ones are used too, or too few are reached.
 */
const violationText = (
  t: TFunction,
  violation: PromotionViolation,
  state: EventPromotionState,
  date: string,
): string => {
  if (violation === "LIMIT_REACHED") {
    if (state.paid.violations.includes("PAID_LIMIT_REACHED")) {
      return t("eventPromotion.paid.allSpent", { date })
    }
    if (state.paid.violations.includes("TOO_FEW_RECIPIENTS")) {
      return t("eventPromotion.paid.tooFew", { date })
    }
  }
  return t(`eventPromotion.violations.${violation}`, { date })
}

function PromotionState({ state, isSoon }: { state: EventPromotionState; isSoon: boolean }) {
  const { t, i18n } = useTranslation()
  const { promotedAt, violations } = state
  const formatDate = (date: Date) => formatLongDate(i18n.resolvedLanguage, date)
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
              {violationText(t, violation, state, formatDate(state.periodEndsAt))}
            </li>
          ))}
        </ul>
        {allowance}
      </>
    )
  }

  return (
    <>
      <PremiumFacts
        facts={FACTS.map(({ icon, key }) => ({ icon, text: t(`eventPromotion.facts.${key}`) }))}
      />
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
