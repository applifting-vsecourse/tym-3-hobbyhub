import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { blockedUsersQueryOptions } from "@/features/user-block/api/userBlockRequests"
import { BlockedUserRow } from "@/features/user-block/components/BlockedUsersSection/BlockedUserRow"

/**
 * ADR-0031: the people the user blocked, in Nastavení, each with
 * "Odblokovat". Only the user sees the list (visibility matrix).
 */
export function BlockedUsersSection() {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useQuery(blockedUsersQueryOptions())

  return (
    <section
      // Where "Správa zablokovaných uživatelů" leads from an event and a group.
      id="blocked"
      aria-labelledby={headingId}
      className="flex scroll-mt-16 flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("userBlocks.settings.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("userBlocks.settings.description")}</p>
      </div>

      {query.isPending ? (
        <Loader
          variant="player"
          label={t("userBlocks.settings.loading")}
        />
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("userBlocks.settings.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("userBlocks.settings.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : query.data.length === 0 ? (
        <p className="typo-body text-muted-foreground">{t("userBlocks.settings.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {query.data.map((user) => (
            <BlockedUserRow
              key={user.id}
              user={user}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
