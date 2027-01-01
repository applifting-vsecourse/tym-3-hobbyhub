import { NotificationType } from '@/modules/notification/domain/notification';

// ADR-0059: what a person can switch off is a topic, not each of the twenty-odd
// types of notification. The order is the order of the switches.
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
const TYPES_OF_TOPIC: Record<EmailTopic, readonly NotificationType[]> = {
  REMINDERS: ['EVENT_REMINDER', 'HOSTED_EVENT_REMINDER'],
  // NEW_REQUESTS is about an event and about a group alike.
  REQUESTS: ['NEW_REQUESTS', 'PARTICIPANT_CANCELLED', 'SUBSTITUTE_TOOK_SEAT'],
  ORGANIZER_MESSAGES: ['EVENT_MESSAGE'],
  FREE_SPOTS: ['SPOT_AVAILABLE'],
  RATINGS: ['RATING_PROMPT', 'HOSTED_RATING_PROMPT'],
  FRIEND_REQUESTS: ['FRIEND_REQUEST'],
  PROMOTIONS: ['EVENT_PROMOTED'],
};

const SWITCHABLE_TYPES = new Set(Object.values(TYPES_OF_TOPIC).flat());

/** Whoever has all of these off has the topic off. */
export const typesOfTopic = (topic: EmailTopic): readonly NotificationType[] =>
  TYPES_OF_TOPIC[topic];

/** The topics switched off, from the types stored with the user. */
export const disabledTopicsOf = (
  disabledTypes: readonly NotificationType[],
): EmailTopic[] =>
  EMAIL_TOPICS.filter((topic) =>
    TYPES_OF_TOPIC[topic].every((type) => disabledTypes.includes(type)),
  );

/** The types to store once exactly these topics are off; the others stay as they are. */
export const disabledTypesWith = (
  disabledTypes: readonly NotificationType[],
  disabledTopics: readonly EmailTopic[],
): NotificationType[] => [
  ...disabledTypes.filter((type) => !SWITCHABLE_TYPES.has(type)),
  ...EMAIL_TOPICS.filter((topic) => disabledTopics.includes(topic)).flatMap(
    (topic) => TYPES_OF_TOPIC[topic],
  ),
];
