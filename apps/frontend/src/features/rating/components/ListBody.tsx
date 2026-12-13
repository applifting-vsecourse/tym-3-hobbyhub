import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import type { RatingsList } from "@/features/rating/components/ratingsList"

/** One list's three states and its rows with "load more". */
export function ListBody<T>({
  list,
  empty,
  children,
}: {
  list: RatingsList<T>
  /** One sentence saying what would appear here. */
  empty: string
  children: (item: T) => ReactNode
}) {
  const { t } = useTranslation()

  if (list.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader
          variant="seats"
          label={t("rating.page.loading")}
        />
      </div>
    )
  }

  const loadError = list.error ? (
    <Alert variant="destructive">
      <AlertTitle>{t("rating.page.loadError")}</AlertTitle>
      <AlertDescription className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          className="max-md:h-11"
          onClick={list.onRetry}
        >
          {t("rating.page.retry")}
        </Button>
      </AlertDescription>
    </Alert>
  ) : null

  if (list.items.length === 0) {
    return loadError ?? <p className="typo-body text-muted-foreground">{empty}</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-border border-t border-border">
        {list.items.map(children)}
      </ul>
      {/* A later page failed: keep what is loaded and retry just that. */}
      {loadError ??
        (list.hasMore ? (
          <Button
            variant="outline"
            className="self-center"
            disabled={list.isLoadingMore}
            onClick={list.onLoadMore}
          >
            {t("rating.mine.loadMore")}
          </Button>
        ) : null)}
    </div>
  )
}
