import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { notificationKeys } from "@/features/notification/api/notificationKeys"

/**
 * ADR-0059: what someone can get no e-mail about, in the order of the switches.
 * What has no topic here (a cancelled event, a payment) always comes.
 */
export const EMAIL_TOPICS = [
  "REMINDERS",
  "REQUESTS",
  "ORGANIZER_MESSAGES",
  "FREE_SPOTS",
  "RATINGS",
  "FRIEND_REQUESTS",
  "PROMOTIONS",
] as const

export type EmailTopic = (typeof EMAIL_TOPICS)[number]

export const emailTopicSchema = z.enum(EMAIL_TOPICS)

const emailSettingsSchema = z.object({ disabledTopics: z.array(emailTopicSchema) })

export const emailSettingsQueryOptions = () =>
  queryOptions({
    queryKey: notificationKeys.emailSettings(),
    queryFn: async () =>
      emailSettingsSchema.parse(await api.get("notifications/email-settings").json()),
  })

/** The whole choice at once; the answer is what was saved. */
export const saveEmailSettings = async (disabledTopics: EmailTopic[]) =>
  emailSettingsSchema.parse(
    await api.put("notifications/email-settings", { json: { disabledTopics } }).json(),
  )

/**
 * ADR-0061: by the signed token of the link in an e-mail; works without signing
 * in. Answers with the topic that is off now.
 */
export const unsubscribe = async (token: string) =>
  z
    .object({ topic: emailTopicSchema })
    .parse(await api.post("notifications/unsubscribe", { searchParams: { token } }).json()).topic
