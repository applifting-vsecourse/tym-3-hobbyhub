import { randomBytes } from 'node:crypto';
import type { APIRequest } from '@playwright/test';
import { MAIL_DOMAIN } from '../environment/mailpit.ts';
import { Api } from './api.ts';
import type { Database } from './database.ts';
import { address, type ActivityName } from './reference.ts';
import { clientHeaders } from './unique.ts';

// Contextual data: the people the scenarios are played by.

export type Credentials = {
  nickname: string;
  email: string;
  password: string;
};

export type Account = Credentials & { id: string; api: Api };

/** Somebody who has no account yet. */
export const newCredentials = (role: string): Credentials => {
  const nickname = `${role}_${randomBytes(4).toString('hex')}`;
  return {
    nickname,
    email: `${nickname}@${MAIL_DOMAIN}`,
    password: `Heslo-${nickname}`,
  };
};

export type AccountOptions = {
  /** Likes the activity and lives at the reference address; otherwise the onboarding is skipped. */
  likes?: ActivityName;
};

const finishOnboarding = async (
  api: Api,
  { likes }: AccountOptions,
): Promise<void> => {
  await api.post('onboarding/skip');
  if (!likes) return;
  // Through the profile: the wizard asks for three activities, and a scenario
  // needs to know exactly what the person likes.
  await api.put('profile/activities', {
    items: [{ activityId: await activityIdOf(api, likes) }],
  });
  const { street, city, postalCode, country, latitude, longitude } = address;
  await api.put('profile/location', {
    street,
    city,
    postalCode,
    country,
    latitude,
    longitude,
    travelRadiusKm: 10,
  });
};

export const activityIdOf = async (
  api: Api,
  name: ActivityName,
): Promise<string> => {
  const activities =
    await api.get<{ id: string; name: string }[]>('activities');
  const activity = activities.find((candidate) => candidate.name === name);
  if (!activity) throw new Error(`The lookups have no activity ${name}`);
  return activity.id;
};

export class AccountFactory {
  private readonly request: APIRequest;
  private readonly database: Database;

  constructor(request: APIRequest, database: Database) {
    this.request = request;
    this.database = database;
  }

  /** A signed-up, verified and signed-in person, free of any events, groups or friends. */
  async create(role: string, options: AccountOptions = {}): Promise<Account> {
    const credentials = newCredentials(role);
    const api = await Api.open(this.request, clientHeaders());
    const { user } = await api.post<{ user: { id: string } }>(
      'auth/sign-up/email',
      {
        email: credentials.email,
        password: credentials.password,
        name: credentials.nickname,
        username: credentials.nickname,
        gender: 'FEMALE',
        birthYear: 1990,
        termsAccepted: true,
        adulthoodConfirmed: true,
        preferredLanguage: 'CS',
      },
    );
    await this.database.verifyEmailOf(user.id);
    await finishOnboarding(api, options);
    return { ...credentials, id: user.id, api };
  }
}
