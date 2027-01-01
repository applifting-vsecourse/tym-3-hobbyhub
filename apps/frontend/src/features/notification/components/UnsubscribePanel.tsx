import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { errorText, isRefusedFor } from "@/lib/apiError"

import { useUnsubscribe } from "@/features/notification/hooks/useNotificationSettings"

/**
 * ADR-0059: the link of a promotion e-mail. Opening it changes nothing, mail
 * scanners do that too; only the button unsubscribes. It never says whose
 * account it is: the e-mail may have been forwarded.
 */
export function UnsubscribePanel({ token }: { token: string | undefined }) {
  const { t } = useTranslation()
  const unsubscribe = useUnsubscribe()
  const isInvalid =
    token === undefined || isRefusedFor(unsubscribe.error, "INVALID_UNSUBSCRIBE_LINK")
  const state = isInvalid ? "invalid" : unsubscribe.isSuccess ? "done" : "ask"

  return (
    <>
      {/* Announced when the button turns the question into the result. */}
      <div
        role="status"
        className="flex flex-col items-center gap-3"
      >
        {state === "ask" ? null : (
          <StatusBadge status={state === "done" ? "approved" : "rejected"}>
            {t(`notifications.unsubscribe.${state}.badge`)}
          </StatusBadge>
        )}
        <h1 className="typo-h1 text-balance text-foreground">
          {t(`notifications.unsubscribe.${state}.title`)}
        </h1>
        <p className="typo-body-lg text-balance text-muted-foreground">
          {t(`notifications.unsubscribe.${state}.description`)}
        </p>
      </div>

      {state === "ask" && unsubscribe.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{errorText(t, unsubscribe.error)}</AlertDescription>
        </Alert>
      ) : null}

      {state === "ask" && token !== undefined ? (
        <Button
          type="button"
          className="max-sm:w-full"
          disabled={unsubscribe.isPending}
          onClick={() => unsubscribe.mutate(token)}
        >
          {unsubscribe.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("notifications.unsubscribe.confirm")}
        </Button>
      ) : (
        <Button
          asChild
          variant="outline"
          className="max-sm:w-full"
        >
          <Link to={ROUTES.settings}>{t("notifications.unsubscribe.settings")}</Link>
        </Button>
      )}
    </>
  )
}
