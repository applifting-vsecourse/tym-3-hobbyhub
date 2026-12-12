import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"

import {
  EVENT_MESSAGE_MAX_LENGTH,
  type MessageRecipient,
} from "@/features/event-message/api/eventMessageSchemas"

// Characters as the server and the database count them: code points, after
// the same `trim()` the server does.
const charCount = (value: string) => [...value].length

const AUDIENCES = ["ALL", "PICKED"] as const

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z
    .object({
      audience: z.enum(AUDIENCES),
      recipientIds: z.array(z.string()),
      message: z
        .string()
        .trim()
        .refine((message) => charCount(message) > 0, {
          message: t("eventMessage.messageRequired"),
        })
        .refine((message) => charCount(message) <= EVENT_MESSAGE_MAX_LENGTH, {
          message: t("eventMessage.messageTooLong", { count: EVENT_MESSAGE_MAX_LENGTH }),
        }),
    })
    .superRefine((values, context) => {
      if (values.audience === "PICKED" && values.recipientIds.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["recipientIds"],
          message: t("eventMessage.recipientsRequired"),
        })
      }
    })

type FormValues = z.infer<ReturnType<typeof createSchema>>

export type EventMessageValues = {
  message: string
  /** Undefined for everyone the organizer may write to. */
  recipientIds?: string[]
}

type EventMessageFormProps = {
  formId: string
  recipients: MessageRecipient[]
  /** What is left of the limit, said above the button. */
  remainingText: string
  isPending: boolean
  errorMessage: string | null
  /** Throws when the server refuses, so the form keeps its text and stays guarded. */
  onSubmit: (values: EventMessageValues) => Promise<void>
}

/**
 * #329: the message to the participants, to all of them or to the ones
 * picked. The sheet around it holds the button. The e-mail carries none of
 * it, which the form says, so nobody counts on it.
 */
export function EventMessageForm({
  formId,
  recipients,
  remainingText,
  isPending,
  errorMessage,
  onSubmit,
}: EventMessageFormProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { audience: "ALL", recipientIds: [], message: "" },
  })
  const audience = useWatch({ control: form.control, name: "audience" })
  const message = useWatch({ control: form.control, name: "message" })
  const recipientsLabelId = `${formId}-recipients`

  return (
    <AppForm
      id={formId}
      form={form}
      onSubmit={(values) =>
        onSubmit({
          message: values.message,
          ...(values.audience === "PICKED"
            ? // In the order of the list, whatever order they were ticked in.
              {
                recipientIds: recipients
                  .map((recipient) => recipient.id)
                  .filter((id) => values.recipientIds.includes(id)),
              }
            : {}),
        })
      }
      className="flex flex-col gap-6 pb-1"
    >
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <FormField
        control={form.control}
        name="audience"
        render={({ field }) => (
          <FormItem className="gap-3">
            <FormLabel>{t("eventMessage.audienceLabel")}</FormLabel>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                // A <label for> does not name a radiogroup, which is no form control.
                aria-label={t("eventMessage.audienceLabel")}
                disabled={isPending}
                className="gap-0"
              >
                {AUDIENCES.map((value) => (
                  <Label
                    key={value}
                    className="min-h-11 gap-3"
                  >
                    <RadioGroupItem value={value} />
                    {value === "ALL"
                      ? t("eventMessage.audience.ALL", { count: recipients.length })
                      : t("eventMessage.audience.PICKED")}
                  </Label>
                ))}
              </RadioGroup>
            </FormControl>
          </FormItem>
        )}
      />

      {audience === "PICKED" ? (
        <FormField
          control={form.control}
          name="recipientIds"
          render={({ field }) => (
            <FormItem className="gap-2">
              <p
                id={recipientsLabelId}
                className="typo-label-lg text-foreground"
              >
                {t("eventMessage.recipientsLabel")}
              </p>
              <ul
                aria-labelledby={recipientsLabelId}
                className="flex flex-col"
              >
                {recipients.map((recipient) => {
                  const isPicked = field.value.includes(recipient.id)
                  return (
                    <li key={recipient.id}>
                      <Label className="min-h-11 gap-3">
                        <Checkbox
                          checked={isPicked}
                          disabled={isPending}
                          onCheckedChange={(checked) =>
                            field.onChange(
                              checked === true
                                ? [...field.value, recipient.id]
                                : field.value.filter((id) => id !== recipient.id),
                            )
                          }
                        />
                        <PersonAvatar
                          name={recipient.name}
                          photo={recipient.image}
                          size="sm"
                        />
                        <span className="min-w-0 break-words">{recipient.name}</span>
                      </Label>
                    </li>
                  )
                })}
              </ul>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}

      <FormField
        control={form.control}
        name="message"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("eventMessage.messageLabel")}</FormLabel>
            <FormControl>
              <Textarea
                rows={5}
                placeholder={t("eventMessage.messagePlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormDescription className="flex justify-between gap-3">
              <span>{t("eventMessage.privacy")}</span>
              <span className="shrink-0 tabular-nums">
                {t("eventMessage.messageCount", {
                  count: charCount(message.trim()),
                  max: EVENT_MESSAGE_MAX_LENGTH,
                })}
              </span>
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <p className="typo-small text-muted-foreground">{remainingText}</p>
    </AppForm>
  )
}
