// #307, ADR-0036: the person's own data, downloaded, and the account deleted
// by its owner. Plain rules, no Nest or Prisma.

/** What an account without a password types to confirm the deletion. */
export const DELETE_CONFIRMATION_WORDS = ['SMAZAT', 'DELETE'] as const;

/** How the owner proves it is them: the password, or the word for a Google-only account. */
export type DeletionConfirmationMethod = 'PASSWORD' | 'CONFIRMATION_WORD';

export type DeletionConfirmation = {
  password?: string;
  confirmation?: string;
};

export type DeletionConfirmationViolation =
  'PASSWORD_REQUIRED' | 'CONFIRMATION_WORD_MISMATCH';

/**
 * Whether the confirmation has what the account's method needs. Whether the
 * password is the right one only the auth service can tell.
 */
export const deletionConfirmationViolations = (
  method: DeletionConfirmationMethod,
  input: DeletionConfirmation,
): DeletionConfirmationViolation[] => {
  if (method === 'PASSWORD') {
    return input.password ? [] : ['PASSWORD_REQUIRED'];
  }
  const word = input.confirmation?.trim().toUpperCase() ?? '';
  return (DELETE_CONFIRMATION_WORDS as readonly string[]).includes(word)
    ? []
    : ['CONFIRMATION_WORD_MISMATCH'];
};

// What the person organizes, as the deletion needs to see it.

export type OrganizedEvent = {
  id: string;
  title: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'FINISHED' | 'NOT_HELD';
  startAt: Date;
  endAt: Date;
  /** Co-organizers in a stable order (by id); the first takes the event over. */
  coOrganizerIds: string[];
};

export type OwnedGroup = {
  id: string;
  name: string;
  status: 'ACTIVE' | 'CANCELLED';
  /** The other admins, the longest-serving first; the first takes the group over. */
  adminIds: string[];
  /** Everybody in the group but the owner. */
  otherMemberCount: number;
};

/**
 * How long a checkout can still be finished: the person is on the gateway's
 * page and comes back with its result. A `PENDING` payment older than this was
 * abandoned (nothing else ever ends it), and the deletion cancels it instead
 * of waiting. With a real gateway a payment that was paid but whose result was
 * lost is cancelled too: see "Důsledky" of ADR-0036.
 */
export const CHECKOUT_OPEN_FOR_MS = 60 * 60 * 1000;

/**
 * A payment the gateway has not settled: a checkout that can still be finished
 * (`PENDING`, younger than `CHECKOUT_OPEN_FOR_MS`) or a refund it refused and
 * we retry (`REFUND_PENDING`). Deleting now would lose the record that the
 * money is owed to, or from, the person (#307, ADR-0036).
 */
export type OpenPayment = { id: string };

/** What stops the deletion: the person has to hand it over or cancel it first. */
export type DeletionBlocker = {
  kind: 'EVENT' | 'GROUP' | 'PAYMENT';
  id: string;
  /** The event's title or the group's name; `Premium` for a payment. */
  name: string;
  /** When the event starts; null for a group. */
  startAt: Date | null;
};

export type DeletionPlan = {
  eventHandovers: { eventId: string; newOrganizerId: string }[];
  eventIdsToDelete: string[];
  groupHandovers: { groupId: string; newOwnerId: string }[];
  groupIdsToDelete: string[];
};

/**
 * An event still to come that other people count on: published and not over.
 * A draft nobody has seen and a cancelled or past event go with the account.
 */
const isRunning = (event: OrganizedEvent, now: Date): boolean =>
  event.status === 'PUBLISHED' && event.endAt > now;

/**
 * What the person is the only organizer of, among what is still running, and
 * the payments not settled yet: the account stays until each one is handed
 * over, cancelled or settled.
 */
export const deletionBlockersOf = (
  events: OrganizedEvent[],
  groups: OwnedGroup[],
  now: Date,
  openPayments: OpenPayment[] = [],
): DeletionBlocker[] => [
  ...events
    .filter(
      (event) => event.coOrganizerIds.length === 0 && isRunning(event, now),
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
    .map((event) => ({
      kind: 'EVENT' as const,
      id: event.id,
      name: event.title,
      startAt: event.startAt,
    })),
  ...groups
    .filter(
      (group) =>
        group.status === 'ACTIVE' &&
        group.adminIds.length === 0 &&
        group.otherMemberCount > 0,
    )
    .map((group) => ({
      kind: 'GROUP' as const,
      id: group.id,
      name: group.name,
      startAt: null,
    })),
  ...openPayments.map((payment) => ({
    kind: 'PAYMENT' as const,
    id: payment.id,
    name: 'Premium',
    startAt: null,
  })),
];

/**
 * What happens to what the person organizes once nothing blocks the deletion:
 * an event with a co-organizer goes to the first of them, a group with
 * another admin to the longest-serving one, the rest is deleted with the
 * account. Call it only when `deletionBlockersOf` is empty.
 */
export const deletionPlanOf = (
  events: OrganizedEvent[],
  groups: OwnedGroup[],
): DeletionPlan => ({
  eventHandovers: events
    .filter((event) => event.coOrganizerIds.length > 0)
    .map((event) => ({
      eventId: event.id,
      newOrganizerId: event.coOrganizerIds[0],
    })),
  eventIdsToDelete: events
    .filter((event) => event.coOrganizerIds.length === 0)
    .map((event) => event.id),
  groupHandovers: groups
    .filter((group) => group.adminIds.length > 0)
    .map((group) => ({ groupId: group.id, newOwnerId: group.adminIds[0] })),
  groupIdsToDelete: groups
    .filter((group) => group.adminIds.length === 0)
    .map((group) => group.id),
});
