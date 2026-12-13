import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { myToppingsQueryOptions } from "@/features/event-topping/api/eventToppingRequests"
import { Usage } from "@/features/event-topping/components/EventToppingUsage/Usage"

/**
 * #298, ADR-0037: the toppings of the paid month on the page of premium: how
 * many are left, and which events are topped now. For someone with premium only.
 */
export function EventToppingUsage({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(myToppingsQueryOptions(userId))

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventTopping.usage.title")}
      </h2>
      {query.isPending ? (
        <Loader
          variant="dice"
          label={t("eventTopping.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            {t("eventTopping.usage.loadError")}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              {t("eventTopping.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Usage overview={query.data} />
      )}
    </section>
  )
}
