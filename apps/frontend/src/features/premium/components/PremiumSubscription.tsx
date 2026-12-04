import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2, RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumCard } from "@/components/hobbyhub/PremiumCard"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { subscriptionQueryOptions } from "@/features/premium/api/premiumRequests"
import type { Subscription } from "@/features/premium/api/premiumSchemas"
import { PremiumBenefits } from "@/features/premium/components/PremiumBenefits"
import {
  useCancelSubscription,
  useResumeSubscription,
  useStartCardChange,
  useStartCheckout,
} from "@/features/premium/hooks/usePremium"
import { formatMoney } from "@/features/premium/lib/formatMoney"

type PremiumSubscriptionProps = { name: string; usage?: ReactNode }

/**
 * #297, ADR-0032: the user's premium and the one thing to do with it: buy,
 * cancel or take the cancellation back. Premium runs to the end of the paid
 * period whatever happens to the renewals. #300: the gold card on top, then
 * what was used of it this month, or what it would unlock.
 */
export function PremiumSubscription({ name, usage }: PremiumSubscriptionProps) {
  const { t } = useTranslation()
  const query = useQuery(subscriptionQueryOptions())

  if (query.isPending) {
    return (
      <>
        <PremiumCard title={t("premium.title")} />
        <Loader
          variant="dice"
          label={t("premium.loading")}
        />
      </>
    )
  }
  if (query.isError) {
    return (
      <>
        <PremiumCard title={t("premium.title")} />
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("premium.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("premium.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </>
    )
  }
  return (
    <SubscriptionState
      subscription={query.data}
      name={name}
      usage={usage}
    />
  )
}

type MembershipState = "none" | "active" | "cancelled" | "renewalFailed"

const membershipOf = (subscription: Subscription): MembershipState => {
  if (!subscription.isPremium) return "none"
  // Premium still runs, but nothing renews it: the renewal failed.
  if (subscription.status === "EXPIRED") return "renewalFailed"
  return subscription.cancelAtPeriodEnd ? "cancelled" : "active"
}

function SubscriptionState({
  subscription,
  name,
  usage,
}: PremiumSubscriptionProps & { subscription: Subscription }) {
  const { t, i18n } = useTranslation()
  const price = formatMoney(
    subscription.price.amount,
    subscription.price.currency,
    i18n.resolvedLanguage,
  )
  const end = subscription.currentPeriodEnd
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(
        subscription.currentPeriodEnd,
      )
    : ""
  const membership = membershipOf(subscription)
  const card = (
    <PremiumCard
      title={t("premium.title")}
      state={t(`premium.state.${membership}`)}
      name={name}
      detail={
        membership !== "none"
          ? t("premium.validUntil", { date: end })
          : subscription.status === "EXPIRED" && end
            ? t("premium.offer.ended", { date: end })
            : t("premium.offer.anytime")
      }
      price={t("premium.offer.price", { price })}
    />
  )

  if (membership === "none") {
    return (
      <>
        {card}
        <PremiumBenefits />
        <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
          <BuyButton label={t("premium.offer.buy", { price })} />
          <p className="typo-small text-muted-foreground">{t("premium.offer.terms")}</p>
        </div>
      </>
    )
  }

  return (
    <>
      {card}
      {usage}
      <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
        <p className="typo-body text-foreground">
          {t(`premium.${membership}.description`, { date: end, price })}
        </p>
        {membership === "renewalFailed" ? (
          <BuyButton label={t("premium.renewalFailed.buy", { price })} />
        ) : (
          <>
            {membership === "cancelled" ? <ResumeButton /> : <CancelAction end={end} />}
            <CardOnFile last4={subscription.cardLast4} />
          </>
        )}
      </div>
    </>
  )
}

// The card the renewals are charged to, and the way to another one.
function CardOnFile({ last4 }: { last4: string | null }) {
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

function BuyButton({ label }: { label: string }) {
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

function ResumeButton() {
  const { t } = useTranslation()
  const resume = useResumeSubscription()

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        disabled={resume.isPending}
        onClick={() => resume.mutate()}
      >
        {resume.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        {t("premium.cancelled.resume")}
      </Button>
      {resume.isError ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("premium.cancelled.resumeFailed")}
        </p>
      ) : null}
    </div>
  )
}

// Not destructive: the cancellation can be taken back until the period ends.
function CancelAction({ end }: { end: string }) {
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
