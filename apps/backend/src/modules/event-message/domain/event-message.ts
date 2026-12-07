import { EventStatus } from '@/modules/event/domain/event';

// #329, ADR-0040: an organizer writes to the approved participants of their
// event, all of them or a few. Plain TypeScript: the limits, the rules and
// whom a message may reach.

/** Characters as Postgres counts them; the column and a CHECK hold it too. */
export const EVENT_MESSAGE_MAX_LENGTH = 1000;
/** The most messages one event sends in any window, all organizers together. */
export const EVENT_MESSAGES_PER_WINDOW = 5;
export const EVENT_MESSAGE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const EVENT_MESSAGE_VIOLATIONS = [
  'EVENT_NOT_PUBLISHED',
  'EVENT_CANCELLED',
  'EVENT_FINISHED',
  'EVENT_HIDDEN',
  'NO_RECIPIENTS',
  'LIMIT_REACHED',
  'RECIPIENT_NOT_PARTICIPANT',
] as const;
export type EventMessageViolation = (typeof EVENT_MESSAGE_VIOLATIONS)[number];

type MessagedEvent = { status: EventStatus; isHidden: boolean; endAt: Date };

/**
 * Why the organizers cannot write to the participants now, whoever they pick.
 * A cancelled event says only that; so does a draft, which has nobody yet.
 */
export const eventMessageViolations = (
  event: MessagedEvent,
  facts: { recipientCount: number; sentInWindow: number },
  now: Date,
): EventMessageViolation[] => {
  if (event.status === 'DRAFT') return ['EVENT_NOT_PUBLISHED'];
  if (event.status === 'CANCELLED') return ['EVENT_CANCELLED'];
  const violations: EventMessageViolation[] = [];
  if (
    event.status === 'FINISHED' ||
    event.status === 'NOT_HELD' ||
    event.endAt.getTime() <= now.getTime()
  ) {
    violations.push('EVENT_FINISHED');
  }
  if (event.isHidden) violations.push('EVENT_HIDDEN');
  if (facts.recipientCount === 0) violations.push('NO_RECIPIENTS');
  if (facts.sentInWindow >= EVENT_MESSAGES_PER_WINDOW) {
    violations.push('LIMIT_REACHED');
  }
  return violations;
};

/** How many messages the event may still send within the window. */
export const remainingMessages = (sentInWindow: number): number =>
  Math.max(0, EVENT_MESSAGES_PER_WINDOW - sentInWindow);

/** Where the window that counts towards the limit starts. */
export const messageWindowStart = (now: Date): Date =>
  new Date(now.getTime() - EVENT_MESSAGE_WINDOW_MS);

/**
 * When the event may send again: once the oldest message of a full window
 * leaves it. Null while there is a message left.
 */
export const nextMessageAllowedAt = (
  sentAtInWindow: readonly Date[],
): Date | null => {
  if (sentAtInWindow.length < EVENT_MESSAGES_PER_WINDOW) return null;
  const newestFirst = [...sentAtInWindow].sort(
    (a, b) => b.getTime() - a.getTime(),
  );
  // The one whose leaving brings the count under the limit.
  const leaving = newestFirst[EVENT_MESSAGES_PER_WINDOW - 1];
  return new Date(leaving.getTime() + EVENT_MESSAGE_WINDOW_MS);
};

/**
 * Whom the message goes to: everyone the sender may write to, or the ones
 * they picked, each once. Picking anybody else sends nothing.
 */
export const messageRecipients = (
  allowedIds: readonly string[],
  pickedIds?: readonly string[],
):
  | { ok: true; recipientIds: string[] }
  | { ok: false; violation: 'RECIPIENT_NOT_PARTICIPANT' } => {
  if (pickedIds === undefined)
    return { ok: true, recipientIds: [...allowedIds] };
  const allowed = new Set(allowedIds);
  const picked = [...new Set(pickedIds)];
  return picked.every((id) => allowed.has(id))
    ? { ok: true, recipientIds: picked }
    : { ok: false, violation: 'RECIPIENT_NOT_PARTICIPANT' };
};

/** Someone the sender may write to, as the form lists them. */
export type MessageRecipient = {
  id: string;
  name: string;
  image: string | null;
};

/** The organizers' view of writing to the participants of one event. */
export type EventMessagingState = {
  recipients: MessageRecipient[];
  violations: EventMessageViolation[];
  limit: number;
  remaining: number;
  // When the next message may go; null while there is one left.
  nextAllowedAt: Date | null;
};

/** What the sender learns once the message went. */
export type SentEventMessage = {
  id: string;
  createdAt: Date;
  recipientCount: number;
  remaining: number;
  nextAllowedAt: Date | null;
};
