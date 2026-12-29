/**
 * ADR-0050: the reactions on offer, in the order they are shown. To change
 * the choice, edit this list, the same keys on the server
 * (`apps/backend/src/modules/direct-message/domain/message-reactions.ts`) and
 * the names under `chat.reactions` in the translations (a missing one does not
 * compile). No migration is needed. A key keeps its meaning for good: messages
 * already hold it.
 */
export const MESSAGE_REACTIONS = [
  { key: "THUMBS_UP", emoji: "👍" },
  { key: "THUMBS_DOWN", emoji: "👎" },
  { key: "HEART", emoji: "❤️" },
  { key: "LAUGH", emoji: "😂" },
  { key: "SAD", emoji: "😢" },
  { key: "SURPRISED", emoji: "😮" },
] as const

export type MessageReaction = (typeof MESSAGE_REACTIONS)[number]["key"]

/** A message's reactions by kind, in the order of the offer; a kind no longer offered is left out. */
export function reactionsByKind(reactions: readonly { userId: string; reaction: string }[]) {
  return MESSAGE_REACTIONS.map(({ key, emoji }) => ({
    key,
    emoji,
    userIds: reactions.filter(({ reaction }) => reaction === key).map(({ userId }) => userId),
  })).filter(({ userIds }) => userIds.length > 0)
}
