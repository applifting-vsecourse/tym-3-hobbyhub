import { NotificationType } from '@/modules/notification/domain/notification';
import {
  EMAIL_TOPICS,
  EmailTopic,
  TYPES_OF_TOPIC,
} from '@/shared/unsubscribe/email-topics';

// The topics live in `shared`, which knows the types as plain words; here they
// have to be types of notification.
const typesOf: Record<EmailTopic, readonly NotificationType[]> = TYPES_OF_TOPIC;

const SWITCHABLE_TYPES = new Set(Object.values(typesOf).flat());

/** The topics switched off, from the types stored with the user. */
export const disabledTopicsOf = (
  disabledTypes: readonly NotificationType[],
): EmailTopic[] =>
  EMAIL_TOPICS.filter((topic) =>
    typesOf[topic].every((type) => disabledTypes.includes(type)),
  );

/** The types to store once exactly these topics are off; the others stay as they are. */
export const disabledTypesWith = (
  disabledTypes: readonly NotificationType[],
  disabledTopics: readonly EmailTopic[],
): NotificationType[] => [
  ...disabledTypes.filter((type) => !SWITCHABLE_TYPES.has(type)),
  ...EMAIL_TOPICS.filter((topic) => disabledTopics.includes(topic)).flatMap(
    (topic) => typesOf[topic],
  ),
];

/** The types to switch off for a topic. */
export const typesOfTopic = (topic: EmailTopic): readonly NotificationType[] =>
  typesOf[topic];
