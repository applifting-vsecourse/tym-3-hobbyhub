import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { Button } from "@/components/ui/button"

import { recentPaymentsQueryOptions } from "@/features/premium/api/paymentRequests"
import { PaymentList } from "@/features/premium/components/payments/PaymentList"
import { PaymentsLoadError } from "@/features/premium/components/payments/PaymentsLoadError"

type RecentPaymentsProps = {
  /** Nothing at all until there is a payment: on the offer, where most people have none. */
  isHiddenWhenEmpty?: boolean
}

/** The last payments on the page of premium, and the way to all of them. */
export function RecentPayments({ isHiddenWhenEmpty = false }: RecentPaymentsProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const { data, isError, refetch } = useQuery(recentPaymentsQueryOptions())

  if (isHiddenWhenEmpty && (data ? data.total === 0 : !isError)) return null
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("premium.payments.title")}
      </h2>

      {/* What is loaded stays when reading it again fails. */}
      {!data ? (
        isError ? (
          <PaymentsLoadError onRetry={() => void refetch()} />
        ) : (
          <Loader
            variant="dice"
            label={t("premium.payments.loading")}
          />
        )
      ) : data.total === 0 ? (
        <p className="typo-body text-muted-foreground">{t("premium.payments.empty")}</p>
      ) : (
        <>
          <PaymentList payments={data.items} />
          {data.total > data.items.length ? (
            <Button
              asChild
              variant="link"
              className="self-start px-0 has-[>svg]:px-0"
            >
              <Link to={ROUTES.payments}>
                {t("premium.payments.showAll")}
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </section>
  )
}
