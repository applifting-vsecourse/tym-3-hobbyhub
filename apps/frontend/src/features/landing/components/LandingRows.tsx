import type { ReactNode } from "react"
import type { LinkProps } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CountdownCard } from "@/components/hobbyhub/cards/CountdownCard"
import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { OrganizerCard } from "@/components/hobbyhub/cards/OrganizerCard"
import { TicketCard } from "@/components/hobbyhub/cards/TicketCard"
import { thisWeekendRange, todayRange } from "@/components/hobbyhub/filters/filterDateRanges"
import { Loader } from "@/components/hobbyhub/Loader"
import { RADIUS_OPTIONS_KM } from "@/lib/eventFilters"

import type {
  Landing,
  LandingEvent,
  LandingRow,
  LandingRowKind,
} from "@/features/landing/api/landingSchemas"
import { HowItWorks } from "@/features/landing/components/HowItWorks"
import type { ActivityLabel } from "@/features/landing/components/LandingRows/activityLabel"
import { CityPicker } from "@/features/landing/components/LandingRows/CityPicker"
import { EventStrip } from "@/features/landing/components/LandingRows/EventStrip"
import { GroupsInvitation } from "@/features/landing/components/LandingRows/GroupsInvitation"
import { GroupStrip } from "@/features/landing/components/LandingRows/GroupStrip"
import { LoadError } from "@/features/landing/components/LandingRows/LoadError"
import { RowSection } from "@/features/landing/components/LandingRows/RowSection"
import { landingDay, landingPlace, landingTime } from "@/features/landing/lib/landingLabels"

type LandingRowsProps = {
  landing: Landing | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  /** A visitor gets the invitation to groups after "Trendy skupiny". */
  isSignedIn: boolean
  /** The visitor's pick of a city for "Ve tvém okolí". */
  onCityChange: (city: string) => void
  activityLabel: ActivityLabel
  /** Injectable so "today" is stable in tests. */
  now?: Date
}

/** The nearest radius the event list offers that still covers the travel radius. */
const radiusOption = (radiusKm: number | null) =>
  RADIUS_OPTIONS_KM.find((option) => radiusKm !== null && option >= radiusKm)

/** Where "Zobrazit vše" of a row leads, if anywhere (#215 scenario 13). */
function seeAllOf(kind: LandingRowKind, landing: Landing, now: Date): LinkProps | null {
  switch (kind) {
    case "lastMinute":
      return { to: ROUTES.events, search: { soon: true } }
    case "today": {
      const { dateFrom, dateTo } = todayRange(now)
      return { to: ROUTES.events, search: { from: dateFrom, to: dateTo } }
    }
    case "weekend": {
      const { dateFrom, dateTo } = thisWeekendRange(now)
      return { to: ROUTES.events, search: { from: dateFrom, to: dateTo } }
    }
    case "liked":
      return landing.interestActivityIds.length > 0
        ? { to: ROUTES.events, search: { activity: landing.interestActivityIds } }
        : null
    case "near": {
      const near = landing.near
      if (!near) return null
      return near.mode === "radius" && near.latitude !== null && near.longitude !== null
        ? {
            to: ROUTES.events,
            search: {
              place: near.city,
              placeLat: near.latitude,
              placeLng: near.longitude,
              radius: radiusOption(near.radiusKm),
            },
          }
        : { to: ROUTES.events, search: { location: near.city } }
    }
    case "groupsForYou":
    case "trendingGroups":
      return { to: ROUTES.groups }
    // "Top akce" has no list of its own; "Kam se chystají tvoji přátelé" gets one with
    // the friends' page.
    case "top":
    case "friends":
      return null
  }
}

/**
 * The pre-filtered rows of the landing page (#215) in the order the server
 * sends them, with "Jak to funguje" after "Top akce" and, for a visitor, the
 * invitation to groups after "Trendy skupiny". A row with nothing in it is
 * not sent; one that failed says so and offers to try again.
 */
export function LandingRows({
  landing,
  isLoading,
  error,
  onRetry,
  isSignedIn,
  onCityChange,
  activityLabel,
  now = new Date(),
}: LandingRowsProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader
          variant="player"
          label={t("landing.rows.loading")}
        />
      </div>
    )
  }

  if (!landing) {
    return (
      <>
        {error ? (
          <LoadError
            title={t("landing.rows.loadError")}
            message={error.message}
            onRetry={onRetry}
          />
        ) : null}
        <HowItWorks />
      </>
    )
  }

  const friendsOf = (event: LandingEvent) =>
    event.friends.map((friend) => ({ name: friend.name, photo: friend.image }))
  const common = (event: LandingEvent) => ({
    title: event.title,
    activity: event.activity.icon,
    taken: event.takenCount,
    min: event.minParticipants,
    max: event.maxParticipants,
    friends: friendsOf(event),
    viewerState: event.viewerState,
    isPromoted: event.isPromoted || event.isTopped,
  })
  const day = (event: LandingEvent) => landingDay(t, event.startAt, now, locale)

  const renderCard = (kind: LandingRowKind, event: LandingEvent): ReactNode => {
    if (kind === "lastMinute") {
      return (
        <CountdownCard
          {...common(event)}
          className="transition-colors duration-200 group-hover:border-primary"
          startAt={event.startAt}
          now={now}
          activityLabel={activityLabel(event.activity)}
          place={landingPlace(t, event)}
        />
      )
    }
    if (kind === "top") {
      return (
        <OrganizerCard
          {...common(event)}
          className="transition-colors duration-200 group-hover:border-primary"
          when={`${day(event)} · ${landingTime(event.startAt, locale)}`}
          organizerName={event.organizerName}
          organizerScore={event.organizerScore}
          // The title next to it says what the photo shows.
          photo={eventPhotoOf(event.imageUrl)}
        />
      )
    }
    return (
      <TicketCard
        {...common(event)}
        day={day(event)}
        time={landingTime(event.startAt, locale)}
        place={landingPlace(t, event)}
      />
    )
  }

  const subtitleOf = (row: LandingRow): ReactNode => {
    if (row.kind === "near" && landing.near) {
      if (landing.near.mode === "radius") {
        return t("landing.rows.near.radius", { radiusKm: landing.near.radiusKm })
      }
      return landing.cities.length > 0 ? (
        <CityPicker
          city={landing.near.city}
          cities={landing.cities}
          onChange={onCityChange}
        />
      ) : (
        t("landing.rows.near.city", { city: landing.near.city })
      )
    }
    if (row.kind === "weekend") {
      const { dateFrom, dateTo } = thisWeekendRange(now)
      const [from, to] = [dateFrom, dateTo].map((iso) => new Date(`${iso}T12:00:00`))
      return new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).formatRange(from!, to!)
    }
    return t(`landing.rows.${row.kind}.text`)
  }

  const sections: ReactNode[] = []
  let hasHow = false
  let hasInvitation = isSignedIn
  landing.rows.forEach((row, index) => {
    const link = seeAllOf(row.kind, landing, now)
    sections.push(
      <RowSection
        key={row.kind}
        index={index}
        title={t(`landing.rows.${row.kind}.title`)}
        subtitle={subtitleOf(row)}
        seeAll={link ? { label: t(`landing.rows.${row.kind}.all`), link } : null}
      >
        {row.status === "error" ? (
          <LoadError
            title={t("landing.rows.rowError")}
            onRetry={onRetry}
          />
        ) : row.groups.length > 0 ? (
          <GroupStrip
            groups={row.groups}
            activityLabel={activityLabel}
          />
        ) : (
          <EventStrip
            events={row.events}
            card={(event) => renderCard(row.kind, event)}
          />
        )}
      </RowSection>,
    )
    // "Jak to funguje" after "Top akce", or after the first row without it.
    if (
      !hasHow &&
      (row.kind === "top" || (index === 0 && !landing.rows.some((other) => other.kind === "top")))
    ) {
      sections.push(<HowItWorks key="how" />)
      hasHow = true
    }
    if (!hasInvitation && row.kind === "trendingGroups") {
      sections.push(<GroupsInvitation key="invitation" />)
      hasInvitation = true
    }
  })

  if (landing.rows.length === 0) {
    sections.push(
      <p
        key="empty"
        className="typo-body text-muted-foreground"
      >
        {t("landing.rows.empty")}
      </p>,
    )
  }
  if (!hasHow) sections.push(<HowItWorks key="how" />)
  if (!hasInvitation) sections.push(<GroupsInvitation key="invitation" />)

  return <div className="flex flex-col gap-12 md:gap-16">{sections}</div>
}
