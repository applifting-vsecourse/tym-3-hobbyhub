import { EventStatus } from '@/modules/event/domain/event';

// ADR-0052: the noticeboard of an event. Its messages are the ones of
// ADR-0040; this is what a reader may do with them.

export const BOARD_REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '😢'] as const;
export type BoardReaction = (typeof BOARD_REACTIONS)[number];
export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 6;
export const POLL_OPTION_MAX_LENGTH = 100;
export const BOARD_PAGE_SIZE = 3;
export const BOARD_PAGE_MAX_SIZE = 50;

/** Reactions and votes go while the event is on: until it ends. */
export const isBoardOpen = (
  event: { status: EventStatus; endAt: Date },
  now: Date,
): boolean =>
  event.status === 'PUBLISHED' && event.endAt.getTime() > now.getTime();

/** A message as the database has it, with everybody's reactions and votes. */
export type BoardMessageRecord = {
  id: string;
  createdAt: Date;
  editedAt: Date | null;
  body: string;
  isForEveryone: boolean;
  mainOrganizerId: string;
  sender: { id: string; name: string; image: string | null };
  reactions: { userId: string; emoji: string }[];
  pollOptions: { id: string; label: string }[];
  pollVotes: { userId: string; optionId: string }[];
};

/** A message as one reader sees it: numbers, never who (ADR-0052). */
export type BoardMessage = {
  id: string;
  createdAt: Date;
  editedAt: Date | null;
  body: string;
  sender: {
    id: string;
    name: string;
    image: string | null;
    isMainOrganizer: boolean;
  };
  // Said to the organizers only.
  isForPicked: boolean;
  canEdit: boolean;
  canDelete: boolean;
  reactions: { emoji: BoardReaction; count: number; isMine: boolean }[];
  poll: {
    options: { id: string; label: string; count: number }[];
    myOptionId: string | null;
  } | null;
};

export type BoardPage = {
  items: BoardMessage[];
  total: number;
  isOrganizer: boolean;
  // Whether reactions and votes are taken now.
  isOpen: boolean;
};

export const boardMessageOf = (
  record: BoardMessageRecord,
  reader: { userId: string; isOrganizer: boolean },
): BoardMessage => ({
  id: record.id,
  createdAt: record.createdAt,
  editedAt: record.editedAt,
  body: record.body,
  sender: {
    ...record.sender,
    isMainOrganizer: record.sender.id === record.mainOrganizerId,
  },
  isForPicked: reader.isOrganizer && !record.isForEveryone,
  // Words are changed only by who wrote them; any organizer takes them down.
  // Not the question of a poll: the votes answer what was asked.
  canEdit:
    reader.isOrganizer &&
    record.pollOptions.length === 0 &&
    record.sender.id === reader.userId,
  canDelete: reader.isOrganizer,
  reactions: BOARD_REACTIONS.map((emoji) => {
    const given = record.reactions.filter((one) => one.emoji === emoji);
    return {
      emoji,
      count: given.length,
      isMine: given.some((one) => one.userId === reader.userId),
    };
  }),
  poll:
    record.pollOptions.length > 0
      ? {
          options: record.pollOptions.map((option) => ({
            ...option,
            count: record.pollVotes.filter((v) => v.optionId === option.id)
              .length,
          })),
          myOptionId:
            record.pollVotes.find((v) => v.userId === reader.userId)
              ?.optionId ?? null,
        }
      : null,
});
