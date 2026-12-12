import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type {
  MyMembershipRequest,
  MyMembershipRequestSection,
} from "@/features/group/api/membershipRequestSchemas"
import { GroupGrid } from "@/features/group/components/listing/GroupGrid"
import { MyMembershipRequestCard } from "@/features/group/components/listing/MyMembershipRequests/MyMembershipRequestCard"
import type { SectionQuery } from "@/features/group/components/listing/MyMembershipRequests/useSectionQuery"

type RequestSectionProps = {
  section: MyMembershipRequestSection
  query: SectionQuery
  /** One sentence saying what would appear here. */
  empty: ReactNode
  /** Only the waiting requests can be withdrawn. */
  onWithdraw?: (request: MyMembershipRequest) => void
}

/** A titled list of requests, a page at a time, with its empty and error states. */
export function RequestSection({ section, query, empty, onWithdraw }: RequestSectionProps) {
  const { t } = useTranslation()
  const requests = query.data?.pages.flatMap((page) => page.items)
  const headingId = `my-requests-${section}-heading`

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t(`groups.myRequests.${section}Title`)}
      </h2>
      <GroupGrid
        items={requests}
        isPending={false}
        // A failed next page keeps the loaded ones; the button below retries it.
        error={requests ? null : query.error}
        onRetry={() => void query.refetch()}
        getKey={(request) => request.id}
        listClassName="flex flex-col gap-3"
        errorTitle={t("groups.myRequests.loadError")}
        renderItem={(request) => (
          <MyMembershipRequestCard
            request={request}
            // Every waiting request is waiting; the section title says so.
            hasStatus={section === "history"}
            onWithdraw={onWithdraw ? () => onWithdraw(request) : undefined}
          />
        )}
        empty={empty}
      />
      {query.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {query.isFetchNextPageError ? (
            <p
              role="alert"
              className="typo-small text-destructive"
            >
              {t("groups.myRequests.loadMoreError")}
            </p>
          ) : null}
          <Button
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? t("groups.list.loadingMore") : t("groups.list.loadMore")}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
