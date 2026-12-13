import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { promotionUsageQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import { Usage } from "@/features/event-promotion/components/EventPromotionUsage/Usage"

/**
 * #300: the promotions of the paid month on the page of premium: how many are
 * left, and which events the others went to. For someone with premium only.
 * #334: one paid for over the monthly limit says so.
 */
export function EventPromotionUsage({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(promotionUsageQueryOptions(userId))

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventPromotion.usage.title")}
      </h2>
      {query.isPending ? (
        <Loader
          variant="dice"
          label={t("eventPromotion.usage.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            {t("eventPromotion.usage.loadError")}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              {t("eventPromotion.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Usage usage={query.data} />
      )}
    </section>
  )
}
