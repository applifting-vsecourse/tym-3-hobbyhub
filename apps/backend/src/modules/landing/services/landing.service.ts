import { LandingEventSelection } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import {
  Landing,
  LANDING_CITIES_LIMIT,
  LANDING_EVENTS_PER_DAY,
  LANDING_EVENTS_PER_ROW,
  LandingEvent,
  LandingPlace,
  LandingRow,
  landingWeekOf,
} from '@/modules/landing/domain/landing';
import { Onboarding } from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Injectable, Logger } from '@nestjs/common';

type Profile = Pick<Onboarding, 'address' | 'travelRadiusKm'>;

// A visitor, or a signed-in person whose profile cannot be read.
const EMPTY_PROFILE: Profile = { address: null, travelRadiusKm: null };

// The landing page puts itself together from what the other modules answer; it
// owns no data. Who may see what stays with the event module: it keeps to the
// public list and the blocks.
@Injectable()
export class LandingService {
  private readonly logger = new Logger(LandingService.name);

  constructor(
    private readonly events: EventsService,
    private readonly onboarding: OnboardingService,
  ) {}

  async getLanding(
    viewer: Identity | undefined,
    query: { city?: string },
    now: Date = new Date(),
  ): Promise<Landing> {
    const { address: home, travelRadiusKm: radiusKm } = viewer
      ? await this.onboarding
          .getOnboardingOf(viewer.id)
          .catch((error: unknown) =>
            this.degrade('profile', error, EMPTY_PROFILE),
          )
      : EMPTY_PROFILE;

    // Around the home within the travel radius; without both, by city: the
    // one picked on the page, else the home city, else the busiest one.
    const around =
      home && radiusKm
        ? { latitude: home.latitude, longitude: home.longitude, radiusKm }
        : undefined;
    // Without the list of cities the page still works: "near" falls back to
    // the picked or the home city, or is left out.
    const cities = around
      ? []
      : await this.events
          .getLandingCities(LANDING_CITIES_LIMIT, viewer, now)
          .catch((error: unknown) => this.degrade('cities', error, []));
    const city = query.city?.trim() || home?.city || cities[0]?.city;
    const place: LandingPlace | null =
      around && home
        ? { mode: 'radius', city: home.city, ...around }
        : city
          ? { mode: 'city', city }
          : null;

    const limit = LANDING_EVENTS_PER_ROW;
    const selections: LandingEventSelection[] = [
      { order: 'top', limit },
      ...(around
        ? [{ order: 'nearest' as const, limit, around }]
        : city
          ? [{ order: 'soonest' as const, limit, city }]
          : []),
    ];
    const days = landingWeekOf(now);
    const [[topIds, nearIds], week] = await Promise.all([
      this.events.getLandingEventIds(selections, viewer, now),
      this.events
        .getLandingDays(days, LANDING_EVENTS_PER_DAY, viewer, now)
        .catch((error: unknown) => this.degrade('week', error, null)),
    ]);

    const cards = await this.landingEvents(
      [
        ...(topIds ?? []),
        ...(nearIds ?? []),
        ...(week ?? []).flatMap((day) => day.eventIds),
      ],
      viewer,
    );
    const cardsOf = (ids: string[]): LandingEvent[] =>
      ids.flatMap((id) => cards?.get(id) ?? []);
    const rowOf = (ids: string[] | null): LandingRow =>
      ids && cards
        ? { status: 'ok', events: cardsOf(ids) }
        : { status: 'error', events: [] };

    return {
      week:
        week && cards
          ? {
              status: 'ok',
              days: week.map(({ eventIds, ...day }) => ({
                ...day,
                events: cardsOf(eventIds),
              })),
            }
          : { status: 'error', days: [] },
      top: rowOf(topIds),
      near: place && { ...rowOf(nearIds), place },
      cities,
    };
  }

  // A part of the page that failed: logged, and replaced by what the page can
  // do without it.
  private degrade<T>(part: string, error: unknown, fallback: T): T {
    this.logger.warn(
      `Landing page without ${part}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return fallback;
  }

  // The cards of the picked events with the viewer's own state on them. Null
  // when the cards cannot be loaded; a state that fails is just left off.
  private async landingEvents(
    pickedIds: string[],
    viewer: Identity | undefined,
  ): Promise<Map<string, LandingEvent> | null> {
    const ids = [...new Set(pickedIds)];
    const [items, states] = await Promise.all([
      this.events
        .getListItemsByIds(ids, viewer)
        .catch((error: unknown) => this.degrade('event cards', error, null)),
      viewer
        ? this.events
            .getViewerStates(ids, viewer.id)
            .catch((error: unknown) =>
              this.degrade('viewer states', error, new Map<string, never>()),
            )
        : new Map<string, never>(),
    ]);
    if (!items) return null;
    return new Map(
      items.map((item) => [
        item.id,
        { ...item, viewerState: states.get(item.id) ?? null },
      ]),
    );
  }
}
