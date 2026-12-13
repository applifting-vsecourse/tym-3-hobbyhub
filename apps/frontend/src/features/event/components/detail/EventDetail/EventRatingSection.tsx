import { useTranslation } from "react-i18next"

import { RatingScore } from "@/components/hobbyhub/rating/RatingScore"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"

/**
 * #236: from three revealed ratings on; before that nothing at all,
 * since an upcoming event has none to show.
 */
export function EventRatingSection({ rating }: { readonly rating: EventDetailData["rating"] }) {
  const { t } = useTranslation()
  if (rating.average === null) return null

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <h2 className="typo-h3 text-foreground">{t("events.detail.rating.title")}</h2>
      <RatingScore
        average={rating.average}
        count={rating.count}
      />
    </section>
  )
}
