// ADR-0050: what one can react to a message with. This list is the only place
// on the server to change. The app draws the emoji by the same keys in
// `apps/frontend/src/features/chat/lib/messageReactions.ts`. A key taken out
// here can no longer be sent; the reactions stored with it stay, so never give
// an old key another meaning. At most 32 characters, as the column holds.
export const MESSAGE_REACTIONS = [
  'THUMBS_UP',
  'THUMBS_DOWN',
  'HEART',
  'LAUGH',
  'SAD',
  'SURPRISED',
] as const;

export type MessageReaction = (typeof MESSAGE_REACTIONS)[number];
