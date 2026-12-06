import { PrismaService } from '@/core/prisma/prisma.service';
import { ONBOARDING_STEPS } from '@/modules/onboarding/domain/onboarding';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import { createUser } from './create-user';
import { POPULAR_ACTIVITY_ICONS } from './seed-events';

// #300: every player signs in with it, to see the invitation in their bell.
export const PLAYER_PASSWORD = 'password8';
const PLAYER_EMAIL_PREFIX = 'hrac';
const ACTIVITIES_PER_PLAYER = 7;
// The trip of the example events from Prague (Padrť) is within it, Brno
// is not.
const TRAVEL_RADIUS_KM = 80;

type City = {
  key: string;
  name: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  players: number;
  // Keys (`Activity.icon`) the players of the city share out between them.
  activityIcons: string[];
};

// The players of a city times 7 activities, divided by the activities, is how
// many people like each: 6 or 7, so a promotion reaches between 5 and 10.
const CITIES: City[] = [
  {
    key: 'praha',
    name: 'Praha',
    postalCode: '11000',
    latitude: 50.0875,
    longitude: 14.4213,
    players: 40,
    activityIcons: [...POPULAR_ACTIVITY_ICONS, 'lan-party', 'ostatni'],
  },
  {
    key: 'brno',
    name: 'Brno',
    postalCode: '60200',
    latitude: 49.1951,
    longitude: 16.6068,
    players: 20,
    activityIcons: POPULAR_ACTIVITY_ICONS.slice(0, 20),
  },
];

export const isSeededPlayer = (user: { email: string }): boolean =>
  new RegExp(`^${PLAYER_EMAIL_PREFIX}(praha|brno)\\d+@example\\.com$`).test(
    user.email,
  );

/**
 * #300, ADR-0034: people with favourite activities and a home, so that the
 * promotion of an event has someone to reach: any popular activity in Prague
 * and the 20 most popular ones in Brno, the developer's own events included.
 * Additive: only the missing players are created, and one that is already there
 * stays as it is.
 */
export async function seedPlayers(
  prisma: PrismaService,
  auth: BetterAuth,
): Promise<void> {
  const activities = await prisma.activity.findMany({
    select: { id: true, icon: true },
  });
  const activityIdOf = new Map(activities.map(({ icon, id }) => [icon, id]));
  const existing = new Set(
    (await prisma.user.findMany({ select: { email: true } })).map(
      (user) => user.email,
    ),
  );

  for (const city of CITIES) {
    for (let index = 0; index < city.players; index += 1) {
      const number = String(index + 1).padStart(2, '0');
      const email = `${PLAYER_EMAIL_PREFIX}${city.key}${number}@example.com`;
      if (existing.has(email)) continue;
      const user = await createUser(prisma, auth, {
        email,
        password: PLAYER_PASSWORD,
        username: `Hrac${city.name}${number}`,
        gender: index % 2 === 0 ? 'FEMALE' : 'MALE',
        birthYear: 1975 + (index % 30),
      });
      await prisma.user.update({
        where: { id: user.id },
        data: {
          homeStreet: `Hráčská ${index + 1}`,
          homeCity: city.name,
          homePostalCode: city.postalCode,
          homeCountry: 'Česko',
          // Spread within a few kilometres of the centre.
          homeLatitude: city.latitude + ((index % 7) - 3) * 0.01,
          homeLongitude: city.longitude + ((index % 5) - 2) * 0.015,
          travelRadiusKm: TRAVEL_RADIUS_KM,
          onboardingStepsDone: ONBOARDING_STEPS.length,
          onboardingCompletedAt: new Date(),
          interests: {
            create: activityIconsOf(city, index).flatMap((icon) => {
              const activityId = activityIdOf.get(icon);
              return activityId ? [{ activityId }] : [];
            }),
          },
        },
      });
    }
  }
}

// Only the promotions of the account the example events belong to.
const EXAMPLE_ORGANIZER_EMAIL = 'caffeinatedduck@example.com';

/**
 * #300: gives the example organizer all 3 promotions back on every `pnpm dev`,
 * and the players their place under the cap, so promoting can be tried every
 * time. The one thing the seed takes away: these promotions and the
 * invitations in the bells. Nobody else's are touched.
 */
export async function resetExamplePromotions(
  prisma: PrismaService,
): Promise<void> {
  const promoter = await prisma.user.findUnique({
    where: { email: EXAMPLE_ORGANIZER_EMAIL },
    select: { id: true },
  });
  if (!promoter) return;
  const invitations = { type: 'EVENT_PROMOTED' as const, actorId: promoter.id };
  // The e-mails still waiting go with them, or they would reach Mailpit after
  // the seed all the same: the delivery outlives its notification.
  await prisma.emailDelivery.updateMany({
    where: { status: 'PENDING', notification: invitations },
    data: { status: 'SKIPPED', skipReason: 'WITHDRAWN', html: '' },
  });
  await prisma.notification.deleteMany({ where: invitations });
  await prisma.eventPromotion.deleteMany({
    where: { promoterId: promoter.id },
  });
  // #298: the toppings come back too, so the example account can try both.
  await prisma.eventTopping.deleteMany({ where: { userId: promoter.id } });
}

// Each player takes the next 7 of the list, round and round, so every
// activity ends up with as many people as the others, give or take one.
const activityIconsOf = (city: City, playerIndex: number): string[] =>
  Array.from(
    { length: ACTIVITIES_PER_PLAYER },
    (_, offset) =>
      city.activityIcons[
        (playerIndex * ACTIVITIES_PER_PLAYER + offset) %
          city.activityIcons.length
      ],
  );
