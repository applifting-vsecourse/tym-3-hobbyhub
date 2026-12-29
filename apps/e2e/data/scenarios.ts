import { activityIdOf, type Account } from './accounts.ts';
import { activities, address, type ActivityName } from './reference.ts';
import { unique } from './unique.ts';

// Scenario data: the state one test starts from, made for it and removed after it.

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export type Event = { id: string; title: string };
export type Group = { id: string; name: string };

type EventOptions = {
  organizer: Account;
  activity?: ActivityName;
  title?: string;
};

export const anEvent = async ({
  organizer,
  activity = activities.tennis,
  title = unique(activity),
}: EventOptions): Promise<Event> => {
  const startAt = new Date(Date.now() + 7 * DAY_MS);
  const { street, city, postalCode, country, latitude, longitude } = address;
  return organizer.api.post<Event>('events', {
    title,
    activityId: await activityIdOf(organizer.api, activity),
    description: 'Rekreační hra, hraje se za každého počasí.',
    isAddressPublic: true,
    approvalMode: 'MANUAL',
    startAt: startAt.toISOString(),
    endAt: new Date(startAt.getTime() + HOUR_MS).toISOString(),
    location: { street, city, postalCode, country, latitude, longitude },
    minParticipants: 2,
    maxParticipants: 4,
    externalOccupiedSpots: 1,
  });
};

export const aParticipationRequest = async (request: {
  event: Event;
  applicant: Account;
}): Promise<void> => {
  await request.applicant.api.post(`events/${request.event.id}/requests`);
};

type GroupOptions = {
  owner: Account;
  activity?: ActivityName;
  name?: string;
};

export const aGroup = async ({
  owner,
  activity = activities.volleyball,
  name = unique(activity),
}: GroupOptions): Promise<Group> =>
  owner.api.post<Group>('groups', {
    name,
    activityId: await activityIdOf(owner.api, activity),
    description: 'Scházíme se každý týden, nováčci vítáni.',
    locationName: address.city,
    latitude: address.latitude,
    longitude: address.longitude,
    approvalMode: 'APPROVAL',
  });

export const aMembershipRequest = async (request: {
  group: Group;
  applicant: Account;
}): Promise<void> => {
  await request.applicant.api.post(`groups/${request.group.id}/requests`);
};

export const aFriendship = async (
  one: Account,
  other: Account,
): Promise<void> => {
  await one.api.post('friends/requests', { recipientId: other.id });
  await other.api.post(`friends/requests/${one.id}/accept`);
};
