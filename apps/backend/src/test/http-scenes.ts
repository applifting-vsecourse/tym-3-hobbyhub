import { MOCK_TEST_CARDS } from '@/shared/payment-gateway/mock-payment-gateway';
import type { Response } from 'supertest';
import type { HttpTestApp, TestUser } from './http-test-app';

// What the HTTP tests of writes start from, made through the API like in the
// app: a rule that changes breaks the scene instead of being walked around.

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

/** The answer of a step a scene needs; throws when the API refused it. */
export const done = (response: Response): Response => {
  if (response.status >= 300) {
    throw new Error(
      `The scene failed: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return response;
};

/** The one body of every refusal, with the reason the client reads. */
export const refusal = (
  statusCode: number,
  code: string,
): Record<string, unknown> => ({
  statusCode,
  code,
  violations: [code],
  message: expect.any(String),
});

/** A published event a week from now. */
export const anEvent = async (
  t: HttpTestApp,
  organizer: TestUser,
  activityId: string,
  details: {
    approvalMode?: 'MANUAL' | 'AUTOMATIC';
    visibility?: 'PUBLIC' | 'PRIVATE';
    maxParticipants?: number;
  } = {},
): Promise<string> => {
  const startAt = new Date(Date.now() + 7 * DAY);
  const response = await t.send(organizer, 'post', '/events', {
    title: 'Čtvrteční florbal',
    description: 'Hrajeme na malé branky.',
    activityId,
    isAddressPublic: true,
    approvalMode: 'MANUAL',
    startAt,
    endAt: new Date(startAt.getTime() + 2 * HOUR),
    location: {
      street: 'Dlouhá 1',
      city: 'Praha',
      postalCode: '11000',
      country: 'Česko',
    },
    minParticipants: 1,
    maxParticipants: 10,
    externalOccupiedSpots: 0,
    ...details,
  });
  return (done(response).body as { id: string }).id;
};

/** A public group; its admins decide who gets in, unless it is OPEN. */
export const aGroup = async (
  t: HttpTestApp,
  owner: TestUser,
  activityId: string,
  approvalMode: 'APPROVAL' | 'OPEN' = 'APPROVAL',
): Promise<string> => {
  const response = await t.send(owner, 'post', '/groups', {
    name: 'Čtvrteční florbalisté',
    description: 'Hrajeme každý čtvrtek.',
    activityId,
    locationName: 'Praha 8',
    latitude: 50.13,
    longitude: 14.44,
    approvalMode,
  });
  return (done(response).body as { id: string }).id;
};

/** Pays on the mock gateway's page; the signed result it sends back. */
export const payAtGateway = async (
  t: HttpTestApp,
  checkout: Response,
  cardNumber: string = MOCK_TEST_CARDS[0].number,
): Promise<string> => {
  const { redirectUrl } = done(checkout).body as { redirectUrl: string };
  const paid = await t.send(undefined, 'post', '/mock-gateway/checkout/pay', {
    session: new URL(redirectUrl).searchParams.get('session'),
    cardNumber,
  });
  const back = (done(paid).body as { redirectUrl: string }).redirectUrl;
  return new URL(back).searchParams.get('checkout') ?? '';
};

export const buyPremium = async (
  t: HttpTestApp,
  person: TestUser,
): Promise<void> => {
  const result = await payAtGateway(
    t,
    await t.send(person, 'post', '/subscription/checkout'),
  );
  done(
    await t.send(person, 'post', '/subscription/checkout/complete', { result }),
  );
};
