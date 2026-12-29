import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { todayRange } from "@/components/hobbyhub/filters/filterDateRanges"
import { GroupsInvitation } from "@/components/hobbyhub/landing/GroupsInvitation"
import { HowItWorks } from "@/components/hobbyhub/landing/HowItWorks"
import { LandingLayout } from "@/components/hobbyhub/landing/LandingLayout"
import { Loader } from "@/components/hobbyhub/Loader"

import type { Landing } from "@/features/landing/api/landingSchemas"
import { LandingHero } from "@/features/landing/components/LandingHero"
import { LandingWeek } from "@/features/landing/components/LandingWeek"
import { LoadError } from "@/features/landing/components/LoadError"
import { NearbyEvents } from "@/features/landing/components/NearbyEvents"
import { TopEvents } from "@/features/landing/components/TopEvents"
import { useWeekSelection } from "@/features/landing/hooks/useWeekSelection"
import { WEEK_ID } from "@/features/landing/lib/landingWeek"

type LandingContentProps = {
  /** Undefined while it loads, or when it failed with `error`. */
  landing: Landing | undefined
  error: Error | null
  onRetry: () => void
  onCityChange: (city: string) => void
  /** The invitation to premium under the events; the page decides who sees it. */
  premiumInvitation?: ReactNode
  /** Injectable so "today" is stable in tests. */
  now?: Date
}

/** The landing page under its header: the question, the week, and the ways in. */
export function LandingContent({
  landing,
  error,
  onRetry,
  onCityChange,
  premiumInvitation,
  now = new Date(),
}: LandingContentProps) {
  const { t } = useTranslation()
  const today = todayRange(now).dateFrom
  const days = landing?.week.days ?? []
  const { selected, select } = useWeekSelection(days)

  return (
    <LandingLayout
      hero={
        <LandingHero
          days={days}
          selected={selected}
          today={today}
        />
      }
      week={{
        id: WEEK_ID,
        label: t("landing.week.label"),
        content: selected ? (
          <LandingWeek
            days={days}
            selected={selected}
            onSelect={select}
            today={today}
          />
        ) : landing || error ? (
          <LoadError
            title={t("landing.loadError")}
            message={error?.message}
            onRetry={onRetry}
          />
        ) : (
          <div className="flex justify-center py-8">
            <Loader
              variant="player"
              label={t("landing.loading")}
            />
          </div>
        ),
      }}
    >
      <HowItWorks />
      {landing ? (
        <TopEvents
          row={landing.top}
          onRetry={onRetry}
          now={now}
        />
      ) : null}
      {landing?.near ? (
        <NearbyEvents
          near={landing.near}
          cities={landing.cities}
          onCityChange={onCityChange}
          onRetry={onRetry}
          now={now}
        />
      ) : null}
      {/* Only under the events, or it would jump down as they load. */}
      {landing ? premiumInvitation : null}
      <GroupsInvitation />
    </LandingLayout>
  )
}
