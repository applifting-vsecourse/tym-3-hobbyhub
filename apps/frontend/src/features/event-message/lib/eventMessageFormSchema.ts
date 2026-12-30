import type { TFunction } from "i18next"
import { z } from "zod"

import { POLL_OPTION_MAX_LENGTH } from "@/features/event-message/api/boardSchemas"
import { EVENT_MESSAGE_MAX_LENGTH } from "@/features/event-message/api/eventMessageSchemas"
import { charCount } from "@/features/event-message/lib/charCount"

export const AUDIENCES = ["ALL", "PICKED"] as const

export const messageSchema = (t: TFunction) =>
  z
    .string()
    .trim()
    .refine((message) => charCount(message) > 0, { message: t("eventMessage.messageRequired") })
    .refine((message) => charCount(message) <= EVENT_MESSAGE_MAX_LENGTH, {
      message: t("eventMessage.messageTooLong", { count: EVENT_MESSAGE_MAX_LENGTH }),
    })

// Built per render so validation messages follow the current language.
export const eventMessageFormSchema = (t: TFunction) =>
  z
    .object({
      audience: z.enum(AUDIENCES),
      recipientIds: z.array(z.string()),
      message: messageSchema(t),
      /** Empty for a message without a poll. */
      pollOptions: z.array(
        z.object({
          label: z
            .string()
            .trim()
            .min(1, t("eventMessage.poll.optionRequired"))
            .refine((label) => charCount(label) <= POLL_OPTION_MAX_LENGTH, {
              message: t("eventMessage.poll.optionTooLong", { count: POLL_OPTION_MAX_LENGTH }),
            }),
        }),
      ),
    })
    .superRefine((values, context) => {
      if (values.audience === "PICKED" && values.recipientIds.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["recipientIds"],
          message: t("eventMessage.recipientsRequired"),
        })
      }
      const labels = values.pollOptions.map((option) => option.label)
      labels.forEach((label, index) => {
        if (label !== "" && labels.indexOf(label) !== index) {
          context.addIssue({
            code: "custom",
            path: ["pollOptions", index, "label"],
            message: t("eventMessage.poll.optionRepeated"),
          })
        }
      })
    })

export type EventMessageFormValues = z.infer<ReturnType<typeof eventMessageFormSchema>>
