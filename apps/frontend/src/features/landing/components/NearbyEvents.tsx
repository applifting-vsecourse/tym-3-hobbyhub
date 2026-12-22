import { Link, type LinkProps } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { TicketCard } from "@/components/hobbyhub/cards/TicketCard"
import { CardStrip } from "@/components/hobbyhub/landing/CardStrip"
import { LandingSection } from "@/components/hobbyhub/landing/LandingSection"
import { RADIUS_OPTIONS_KM } from "@/lib/eventFilters"

import type { Landing, LandingNear } from "@/features/landing/api/landingSchemas"
import { EventCardLink } from "@/features/landing/components/EventCardLink"
import { LoadError } from "@/features/landing/components/LoadError"
import { CityPicker } from "@/features/landing/components/NearbyEvents/CityPicker"
import {
  landingCardOf,
  landingDay,
  landingPlace,
  landingTime,
} from "@/features/landing/lib/landingLabels"

type NearbyEventsProps = {
  near: LandingNear
  cities: Landing["cities"]
  onCityChange: (city: string) => void
  onRetry: () => void
  now: Date
}

/** The nearest radius the event list offers that still covers the travel radius. */
const radiusOption = (radiusKm: number | null) =>
  RADIUS_OPTIONS_KM.find((option) => radiusKm !== null && option >= radiusKm)

/** The event list narrowed to the same place. */
const allNearby = ({ place }: LandingNear): LinkProps =>
  place.mode === "radius" && place.latitude !== null && place.longitude !== null
    ? {
        to: ROUTES.events,
        search: {
          place: place.city,
          placeLat: place.latitude,
          placeLng: place.longitude,
          radius: radiusOption(place.radiusKm),
        },
      }
    : { to: ROUTES.events, search: { location: place.city } }

/**
 * "Ve tvém okolí": in the city the visitor picks, or around the home of
 * someone who told us how far they travel.
 */
export function NearbyEvents({ near, cities, onCityChange, onRetry, now }: NearbyEventsProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language

  return (
    <LandingSection
      headingId="near-heading"
      title={t("landing.near.title")}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {near.place.mode === "city" && cities.length > 0 ? (
          <CityPicker
            city={near.place.city}
            cities={cities}
            onChange={onCityChange}
          />
        ) : (
          <p className="typo-note text-muted-foreground">
            {near.place.mode === "radius"
              ? t("landing.near.radius", { radiusKm: near.place.radiusKm })
              : t("landing.near.city", { city: near.place.city })}
          </p>
        )}
        <Link
          {...allNearby(near)}
          className="ml-auto flex min-h-11 items-center rounded-md typo-label-lg text-highlight outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {t("landing.near.all")}
        </Link>
      </div>
      {near.status === "error" ? (
        <LoadError
          title={t("landing.rowError")}
          onRetry={onRetry}
        />
      ) : near.events.length > 0 ? (
        <CardStrip
          layout="strip"
          cards={near.events.map((event) => ({
            id: event.id,
            card: (
              <EventCardLink eventId={event.id}>
                <TicketCard
                  {...landingCardOf(event)}
                  day={landingDay(t, event.startAt, now, locale)}
                  time={landingTime(event.startAt, locale)}
                  place={landingPlace(t, event)}
                  className="transition-colors group-hover:border-primary"
                />
              </EventCardLink>
            ),
          }))}
        />
      ) : (
        <p className="typo-body text-muted-foreground">{t("landing.near.empty")}</p>
      )}
    </LandingSection>
  )
}
