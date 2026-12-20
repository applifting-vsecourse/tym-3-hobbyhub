// ADR-0049: private messages between two friends. Plain TypeScript: the
// limits, the rules and the shapes the other layers share.

/** Characters as Postgres counts them; the column and a CHECK hold it too. */
export const DIRECT_MESSAGE_MAX_LENGTH = 1000;
/** The most messages one sender sends in any window, all conversations together. */
export const DIRECT_MESSAGES_PER_WINDOW = 30;
export const DIRECT_MESSAGE_WINDOW_MS = 60 * 1000;

export const CONVERSATIONS_PAGE_SIZE = 20;
export const DIRECT_MESSAGES_PAGE_SIZE = 30;

export const DIRECT_MESSAGE_VIOLATIONS = ['MESSAGE_LIMIT_REACHED'] as const;
export type DirectMessageViolation = (typeof DIRECT_MESSAGE_VIOLATIONS)[number];

/** Where the window that counts towards the limit starts. */
export const directMessageWindowStart = (now: Date): Date =>
  new Date(now.getTime() - DIRECT_MESSAGE_WINDOW_MS);

/**
 * Why the message cannot go now, from how many the sender sent within the
 * window. Never throws.
 */
export const directMessageViolations = (
  sentInWindow: number,
): DirectMessageViolation[] =>
  sentInWindow >= DIRECT_MESSAGES_PER_WINDOW ? ['MESSAGE_LIMIT_REACHED'] : [];

/**
 * When the sender may write again: once the oldest message of a full window
 * leaves it. Null while there is room.
 */
export const nextDirectMessageAllowedAt = (
  sentAtInWindow: readonly Date[],
): Date | null => {
  if (sentAtInWindow.length < DIRECT_MESSAGES_PER_WINDOW) return null;
  const newestFirst = [...sentAtInWindow].sort(
    (a, b) => b.getTime() - a.getTime(),
  );
  const leaving = newestFirst[DIRECT_MESSAGES_PER_WINDOW - 1];
  return new Date(leaving.getTime() + DIRECT_MESSAGE_WINDOW_MS);
};

/** The other side of a conversation, as their public profile shows them. */
export type ConversationPartner = {
  id: string;
  name: string;
  image: string | null;
};

export type DirectMessage = {
  id: string;
  body: string;
  createdAt: Date;
  senderId: string;
};

/** A row of the overview: whom, the last message and what is unread. */
export type ConversationSummary = {
  friend: ConversationPartner;
  lastMessage: { body: string; createdAt: Date; isMine: boolean };
  unreadCount: number;
};

export type ConversationPage = {
  items: ConversationSummary[];
  /** Where the next page starts; null on the last one. */
  nextOffset: number | null;
};

/** A page of one conversation, newest first. */
export type DirectMessagePage = {
  friend: ConversationPartner;
  items: DirectMessage[];
  /** The id to ask for older messages with; null when there are none. */
  nextBefore: string | null;
};

/** What happened, for the event stream of the people concerned. */
export type DirectMessageEvent =
  | { type: 'message'; friendId: string; message: DirectMessage }
  | { type: 'read'; friendId: string };
