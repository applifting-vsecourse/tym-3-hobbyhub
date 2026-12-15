// #367: the "Profil uživatele" table of docs/visibility-matrix/README.md over
// HTTP: what each role really gets of one person, through BetterAuth, the
// guards, the controller and the response DTO. Personal data first: the
// e-mail, the year of birth, the gender. On request:
//   DB_TESTS=1 pnpm backend test public-profile.http
import 'dotenv/config';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';
import type { Test } from 'supertest';

// React Email imports dynamically, which jest cannot; the sign-up's e-mail is
// none of these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const BIRTH_YEAR = 1987;
const GENDER = 'FEMALE';

// "Veřejný profil je přezdívka, fotka, bio, seznam zájmů a průměrné
// hodnocení. Nic víc." Plus what the viewer's own relation to the person
// says, and the premium badge (ADR-0041).
const PUBLIC_KEYS = [
  'bio',
  'cover',
  'id',
  'image',
  'interests',
  'isBlockedByMe',
  'isPremium',
  'name',
  'ratings',
  'relation',
];
// #226: a friend also gets the events the person lets friends see.
const FRIEND_EVENT_KEYS = ['pastEvents', 'upcomingEvents'];

describeDb('visibility matrix over HTTP: the public profile (#367)', () => {
  let t: HttpTestApp;
  let person: TestUser;
  let stranger: TestUser;
  let friend: TestUser;
  let organizer: TestUser;
  let categoryId: string;
  let eventId: string;

  beforeAll(async () => {
    t = await createHttpTestApp();
    person = await t.aSignedInUser('Dotycna', {
      gender: GENDER,
      birthYear: BIRTH_YEAR,
    });
    stranger = await t.aSignedInUser('Cizi');
    friend = await t.aSignedInUser('Pritel');
    organizer = await t.aSignedInUser('Organizator');

    const [userAId, userBId] = [person.id, friend.id].sort();
    await t.prisma.friendship.create({
      data: { userAId: userAId!, userBId: userBId! },
    });
    // #227: let friends see both the past and the upcoming events, so the
    // friend gets the most a friend can.
    await t.prisma.user.update({
      where: { id: person.id },
      data: { friendsSeeEventHistory: true, friendsSeeUpcomingEvents: true },
    });

    // The organizer of an event the person has an approved seat on.
    const category = await t.prisma.activityCategory.create({
      data: {
        name: `http-${Math.random().toString(36).slice(2)}`,
        icon: `http-${Math.random().toString(36).slice(2)}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    const activity = await t.prisma.activity.create({
      data: {
        name: `http-${Math.random().toString(36).slice(2)}`,
        icon: 'florbal',
        categoryId,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    const startAt = new Date(Date.now() + 7 * DAY);
    const event = await t.prisma.event.create({
      data: {
        title: 'Čtvrteční florbal',
        description: 'Hrajeme na malé branky.',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        venueType: 'PLACE',
        startAt,
        endAt: new Date(startAt.getTime() + 2 * HOUR),
        minParticipants: 2,
        maxParticipants: 10,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId: activity.id,
        organizerId: organizer.id,
      },
    });
    eventId = event.id;
    await t.prisma.participation.create({
      data: { eventId, userId: person.id, status: 'APPROVED' },
    });
  }, 60_000);

  afterAll(async () => {
    await t.prisma.event.deleteMany({ where: { id: eventId } });
    await t.prisma.activity.deleteMany({ where: { categoryId } });
    await t.prisma.activityCategory.delete({ where: { id: categoryId } });
    await t.close();
  });

  const profileOf = (viewer?: TestUser): Test => {
    const call = t.http().get(`/api/profile/${person.id}`);
    return viewer ? call.set('cookie', viewer.cookie) : call;
  };

  /** The person's private details that show up anywhere in the body. */
  const privateIn = (body: unknown): string[] => {
    const text = JSON.stringify(body);
    return [
      ['email', person.email],
      ['birthYear', String(BIRTH_YEAR)],
      ['gender', GENDER],
    ]
      .filter(([, value]) => text.includes(value!))
      .map(([key]) => key!);
  };

  it('a visitor gets nothing of the person', async () => {
    const response = await profileOf();

    expect(response.status).toBe(401);
    expect(privateIn(response.body)).toEqual([]);
    expect(JSON.stringify(response.body)).not.toContain(person.id);
  });

  it.each([
    ['a signed-in stranger', (): TestUser => stranger],
    ['the organizer of their seat', (): TestUser => organizer],
  ])('%s gets the public profile and nothing more', async (_role, viewer) => {
    const response = await profileOf(viewer());

    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(PUBLIC_KEYS);
    expect(privateIn(response.body)).toEqual([]);
  });

  it('a friend gets the public profile and the events allowed to friends, no personal data', async () => {
    const response = await profileOf(friend);

    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(
      [...PUBLIC_KEYS, ...FRIEND_EVENT_KEYS].sort(),
    );
    expect(response.body.relation).toBe('friends');
    expect(privateIn(response.body)).toEqual([]);
  });

  it('only the person gets their year of birth and gender, from their own profile', async () => {
    const response = await t
      .http()
      .get('/api/profile')
      .set('cookie', person.cookie);

    expect(response.status).toBe(200);
    // The e-mail is not in the profile at all (profile.response.dto.spec.ts).
    expect(privateIn(response.body).sort()).toEqual(['birthYear', 'gender']);
  });

  it('only the person gets their e-mail, from their own session', async () => {
    const response = await t
      .http()
      .get('/api/auth/get-session')
      .set('cookie', person.cookie);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: person.id,
      email: person.email,
    });
  });

  it('the session does not carry what the person agreed to at sign-up', async () => {
    const stored = await t.prisma.user.findUniqueOrThrow({
      where: { id: person.id },
    });
    const response = await t
      .http()
      .get('/api/auth/get-session')
      .set('cookie', person.cookie);

    // Without a stored value the test would pass whatever the session returns.
    expect(stored.privacyVersion).not.toBeNull();
    expect(response.body.user.id).toBe(person.id);
    for (const key of ['termsAcceptedAt', 'termsVersion', 'privacyVersion']) {
      expect(response.body.user).not.toHaveProperty(key);
    }
  });
});
