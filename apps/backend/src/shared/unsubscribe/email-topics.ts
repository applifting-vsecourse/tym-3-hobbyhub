// ADR-0059: what a person can switch off is a topic, not each of the twenty-odd
// types of notification. Shared, because the outbox (core) asks for the topic
// of an e-mail as well as the notification module. The order is the order of
// the switches.
export const EMAIL_TOPICS = [
  'REMINDERS',
  'REQUESTS',
  'ORGANIZER_MESSAGES',
  'FREE_SPOTS',
  'RATINGS',
  'FRIEND_REQUESTS',
  'PROMOTIONS',
] as const;

export type EmailTopic = (typeof EMAIL_TOPICS)[number];

// A type missing here always comes by e-mail: without it someone would travel
// to a cancelled event, or not know about their own money.
export const TYPES_OF_TOPIC = {
  REMINDERS: ['EVENT_REMINDER', 'HOSTED_EVENT_REMINDER'],
  // NEW_REQUESTS is about an event and about a group alike.
  REQUESTS: ['NEW_REQUESTS', 'PARTICIPANT_CANCELLED', 'SUBSTITUTE_TOOK_SEAT'],
  ORGANIZER_MESSAGES: ['EVENT_MESSAGE'],
  FREE_SPOTS: ['SPOT_AVAILABLE'],
  RATINGS: ['RATING_PROMPT', 'HOSTED_RATING_PROMPT'],
  FRIEND_REQUESTS: ['FRIEND_REQUEST'],
  PROMOTIONS: ['EVENT_PROMOTED'],
} as const satisfies Record<EmailTopic, readonly string[]>;

/** The topic of a type of notification; null when its e-mail always comes. */
export const emailTopicOf = (type: string): EmailTopic | null =>
  EMAIL_TOPICS.find((topic) =>
    (TYPES_OF_TOPIC[topic] as readonly string[]).includes(type),
  ) ?? null;
