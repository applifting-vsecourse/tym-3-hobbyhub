import { useId, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"

import { activityCategoryName } from "@/components/hobbyhub/activity/activityCategoryName"
import { ActivityTag } from "@/components/hobbyhub/activity/ActivityChoices/ActivityTag"
import { ActivityCombobox } from "@/components/hobbyhub/activity/ActivityCombobox"
import { isCategoryKey } from "@/components/hobbyhub/activity/ActivityIcon"
import type { ActivityOption } from "@/components/hobbyhub/activity/activityOption"
import { CategoryIcon } from "@/components/hobbyhub/activity/CategoryIcon"
import { ChosenCount } from "@/components/hobbyhub/activity/ChosenCount"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { chosenCountIn, groupByCategory, sortOptions } from "@/lib/activityOptions"

/** How many of the most popular activities stand above the categories. */
export const POPULAR_COUNT = 9

type ActivityChoicesProps = {
  activities: ActivityOption[]
  /** Display name of an activity; the activity feature owns the translation. */
  activityLabel: (activity: ActivityOption) => string
  chosenIds: string[]
  onToggle: (id: string) => void
}

/**
 * Výběr aktivit v onboardingu (DESIGN.md allows tags here only): everything to
 * tap on one page, for someone who has never seen the app. The same search as
 * in the forms, the most popular activities as tags and under them every
 * category, which opens to its own tags and says how many of them are chosen.
 * An activity found by the search gets its tag right under the field and keeps
 * it, so what was added is seen and can be taken back.
 */
export function ActivityChoices({
  activities,
  activityLabel,
  chosenIds,
  onToggle,
}: ActivityChoicesProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const searchId = useId()
  const popularId = useId()

  const options = useMemo(
    () =>
      sortOptions(
        activities.map((activity) => ({
          id: activity.id,
          label: activityLabel(activity),
          icon: activity.icon,
          category: activity.category,
        })),
        language,
      ),
    [activities, activityLabel, language],
  )
  const popular = useMemo(
    () =>
      activities
        .flatMap((activity) =>
          activity.popularityRank ? [{ activity, rank: activity.popularityRank }] : [],
        )
        .sort((a, b) => a.rank - b.rank)
        .slice(0, POPULAR_COUNT)
        .map(({ activity }) => ({ id: activity.id, label: activityLabel(activity) })),
    [activities, activityLabel],
  )
  const isPopular = (id: string) => popular.some((activity) => activity.id === id)
  // The ones chosen before the step opened start with a tag too.
  const [foundIds, setFoundIds] = useState(() => chosenIds.filter((id) => !isPopular(id)))
  const found = foundIds.flatMap((id) => options.filter((option) => option.id === id))
  const unchosen = options.filter((option) => !chosenIds.includes(option.id))
  // Said aloud: the list closes and nothing else tells a screen reader that
  // the activity was added.
  const [announcement, setAnnouncement] = useState("")
  const addFound = (id: string) => {
    onToggle(id)
    if (!isPopular(id) && !foundIds.includes(id)) setFoundIds([id, ...foundIds])
    const added = options.find((option) => option.id === id)
    if (added) setAnnouncement(t("onboarding.activities.added", { activity: added.label }))
  }
  const categories = groupByCategory(options, (category) => activityCategoryName(t, category))
  // An activity without a category would have nowhere to open from.
  const loose = options.filter((option) => !option.category)

  const tags = (items: { id: string; label: string }[]) => (
    <div className="flex flex-wrap gap-2">
      {items.map(({ id, label }) => (
        <ActivityTag
          key={id}
          label={label}
          isChosen={chosenIds.includes(id)}
          onToggle={() => onToggle(id)}
        />
      ))}
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <label
            htmlFor={searchId}
            className="typo-label-lg text-foreground"
          >
            {t("onboarding.activities.search")}
          </label>
          <ActivityCombobox
            id={searchId}
            options={unchosen}
            // Always empty: choosing an option adds it to the tags below.
            value=""
            onValueChange={addFound}
            placeholder={t("onboarding.activities.choose")}
            disabled={unchosen.length === 0}
          />
        </div>
        {found.length > 0 ? tags(found) : null}
      </div>
      <p
        role="status"
        className="sr-only"
      >
        {announcement}
      </p>
      {popular.length > 0 ? (
        <section
          aria-labelledby={popularId}
          className="flex flex-col gap-3"
        >
          <h2
            id={popularId}
            className="typo-label-lg text-foreground"
          >
            {t("onboarding.activities.popular")}
          </h2>
          {tags(popular)}
        </section>
      ) : null}
      {loose.length > 0 ? tags(loose) : null}
      <Accordion
        type="single"
        collapsible
      >
        {categories.map((category) => (
          <AccordionItem
            key={category.id}
            value={category.id}
            className="border-t border-b-0"
          >
            <AccordionTrigger
              heading="h2"
              className="items-center py-3"
            >
              {/* In a span of its own: the kit turns every icon right under the
                  trigger when the item opens, and only the chevron should turn. */}
              <span className="flex flex-1 items-center gap-3">
                {isCategoryKey(category.icon) ? (
                  <CategoryIcon
                    category={category.icon}
                    className="size-5 text-muted-foreground"
                  />
                ) : null}
                {category.label}
              </span>
              <ChosenCount count={chosenCountIn(category, chosenIds)} />
            </AccordionTrigger>
            <AccordionContent className="pt-1">{tags(category.options)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  )
}
