import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowUpToLine, BadgeCheck, CalendarClock, Loader2, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumAllowance } from "@/components/hobbyhub/PremiumAllowance"
import { PremiumButton } from "@/components/hobbyhub/PremiumButton"
import { PremiumFacts } from "@/components/hobbyhub/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import {
  myToppingsQueryOptions,
  ToppingRefusedError,
} from "@/features/event-topping/api/eventToppingRequests"
import type { ToppingAllowance } from "@/features/event-topping/api/eventToppingSchemas"
import { useTopEvent } from "@/features/event-topping/hooks/useTopEvent"

type TopEventActionProps = {
  readonly event: { id: string; startAt: Date; isTopped: boolean }
  /** The signed-in main organizer; the page shows the action to nobody else. */
  readonly userId: string
  /** Opens the sheet once as the page opens: right after the event was created. */
  readonly isOffered?: boolean
  /** Called once the offer was handled, to drop it from the address. */
  readonly onOfferShown?: () => void
  /** What the button sits on: the page, or the dark roster surface. */
  readonly surface?: "light" | "dark"
}

const FACTS: { icon: LucideIcon; key: "first" | "until" | "label" }[] = [
  { icon: ArrowUpToLine, key: "first" },
  { icon: CalendarClock, key: "until" },
  { icon: BadgeCheck, key: "label" },
]

/**
 * #298, ADR-0036: "Topovat akci" among the organizer's tools, and the premium
 * sheet behind it. The gold header says until when the event goes first; the
 * body what topping does and how many toppings the paid month has left. With
 * none left, or without premium, it says why and leads on instead.
 */
export function TopEventAction({
  event,
  userId,
  isOffered = false,
  onOfferShown,
  surface,
}: TopEventActionProps) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const overview = useQuery(myToppingsQueryOptions(userId))
  const topEvent = useTopEvent(event.id)
  const allowance = overview.data?.allowance
  const canTop =
    !event.isTopped && allowance !== undefined && allowance !== null && allowance.remaining > 0

  // Right after creating the event: offer it once the allowance is known,
  // unless there is nothing to offer, then let the page drop the offer.
  const [isOfferHandled, setIsOfferHandled] = useState(false)
  if (isOffered && !isOfferHandled && !overview.isPending) {
    setIsOfferHandled(true)
    if (canTop) setIsOpen(true)
  }
  useEffect(() => {
    if (isOfferHandled && isOffered) onOfferShown?.()
  }, [isOfferHandled, isOffered, onOfferShown])

  const until = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    day: "numeric",
    month: "numeric",
  }).format(event.startAt)

  const handleTop = () =>
    topEvent.mutate(undefined, {
      onSuccess: () => {
        setIsOpen(false)
        toast.success(t("eventTopping.done"))
      },
    })

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => {
          topEvent.reset()
          setIsOpen(true)
        }}
      >
        {t(event.isTopped ? "eventTopping.openTopped" : "eventTopping.open")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t("eventTopping.title")}
        premium={
          event.isTopped || canTop
            ? {
                figure: t("eventTopping.until", { date: until }),
                text: t(event.isTopped ? "eventTopping.isFirst" : "eventTopping.willBeFirst"),
              }
            : {}
        }
        footer={
          canTop ? (
            <Button
              type="button"
              className="w-full"
              disabled={topEvent.isPending}
              onClick={handleTop}
            >
              {topEvent.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventTopping.submit")}
            </Button>
          ) : allowance === null ? (
            <Button
              asChild
              className="w-full"
            >
              <Link to={ROUTES.premium}>{t("eventTopping.toPremium")}</Link>
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {topEvent.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {topEvent.error instanceof ToppingRefusedError
                  ? t(`eventTopping.violations.${topEvent.error.violations[0]}`, {
                      date: formatDate(i18n.resolvedLanguage, allowance?.renewsAt),
                    })
                  : t("eventTopping.failed")}
              </AlertDescription>
            </Alert>
          ) : null}
          {overview.isPending ? (
            <div className="flex justify-center py-4">
              <Loader
                variant="dice"
                label={t("eventTopping.loading")}
              />
            </div>
          ) : overview.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-3">
                {t("eventTopping.loadError")}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-md:h-11"
                  onClick={() => void overview.refetch()}
                >
                  {t("eventTopping.retry")}
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <ToppingState
              allowance={allowance ?? null}
              isTopped={event.isTopped}
            />
          )}
        </div>
      </ResponsiveSheet>
    </>
  )
}

const formatDate = (language: string | undefined, date: Date | undefined) =>
  date ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(date) : ""

function ToppingState({
  allowance,
  isTopped,
}: {
  allowance: ToppingAllowance | null
  isTopped: boolean
}) {
  const { t, i18n } = useTranslation()

  if (!allowance) {
    return <p className="typo-body text-foreground">{t("eventTopping.noPremium")}</p>
  }

  const renewsOn = formatDate(i18n.resolvedLanguage, allowance.renewsAt)
  const allowanceRow = (
    <div className="border-t border-border pt-4">
      <PremiumAllowance
        remaining={allowance.remaining}
        limit={allowance.limit}
        label={t("eventTopping.remaining", {
          count: allowance.remaining,
          limit: allowance.limit,
          date: renewsOn,
        })}
      />
    </div>
  )

  if (isTopped) {
    return (
      <>
        <p className="typo-body text-foreground">{t("eventTopping.topped")}</p>
        {allowanceRow}
      </>
    )
  }

  if (allowance.remaining <= 0) {
    return (
      <>
        <p className="typo-body text-foreground">
          {t("eventTopping.violations.NO_TOPPING_LEFT", { date: renewsOn })}
        </p>
        {allowanceRow}
      </>
    )
  }

  return (
    <>
      <PremiumFacts
        facts={FACTS.map(({ icon, key }) => ({ icon, text: t(`eventTopping.facts.${key}`) }))}
      />
      {allowanceRow}
      <p className="typo-small text-muted-foreground">{t("eventTopping.once")}</p>
    </>
  )
}
