import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { DeletionBlocker } from "@/features/auth/api/accountSchemas"

export function DeletionBlockers({
  blockers,
  onClose,
}: {
  blockers: DeletionBlocker[]
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" })

  return (
    <div className="flex flex-col gap-4 pb-1">
      <p className="typo-body text-foreground">{t("account.delete.blockedIntro")}</p>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {blockers.map((blocker) => (
          <li
            key={`${blocker.kind}-${blocker.id}`}
            className="flex flex-col gap-0.5 py-3"
          >
            {blocker.kind === "PAYMENT" ? (
              <span className="typo-body font-medium text-foreground">
                {t("account.delete.blockerPayment")}
              </span>
            ) : blocker.kind === "EVENT" ? (
              <Link
                to="/events/$eventId"
                params={{ eventId: blocker.id }}
                className="typo-body font-medium text-foreground underline underline-offset-4"
              >
                {blocker.name}
              </Link>
            ) : (
              <Link
                to="/groups/$groupId"
                params={{ groupId: blocker.id }}
                className="typo-body font-medium text-foreground underline underline-offset-4"
              >
                {blocker.name}
              </Link>
            )}
            <span className="typo-small text-muted-foreground">
              {blocker.kind === "PAYMENT"
                ? t("account.delete.blockerPaymentHint")
                : blocker.kind === "EVENT" && blocker.startAt
                  ? t("account.delete.blockerEvent", { date: date.format(blocker.startAt) })
                  : t("account.delete.blockerGroup")}
            </span>
          </li>
        ))}
      </ul>
      {blockers.some((blocker) => blocker.kind !== "PAYMENT") ? (
        <p className="typo-small text-muted-foreground">{t("account.delete.blockedHint")}</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={onClose}
      >
        {t("account.delete.close")}
      </Button>
    </div>
  )
}
