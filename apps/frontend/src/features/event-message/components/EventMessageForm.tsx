import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { PollFields } from "@/features/event-message/components/EventMessageForm/PollFields"
import { RecipientsField } from "@/features/event-message/components/EventMessageForm/RecipientsField"
import { charCount } from "@/features/event-message/lib/charCount"
import {
  AUDIENCES,
  eventMessageFormSchema,
  type EventMessageFormValues,
} from "@/features/event-message/lib/eventMessageFormSchema"

export type EventMessageValues = {
  message: string
  /** Undefined for everyone the organizer may write to. */
  recipientIds?: string[]
  /** Answers of a poll the message asks. */
  pollOptions?: string[]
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
 * The message to the participants, to all of them or to the ones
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
  const schema = useMemo(() => eventMessageFormSchema(t), [t])
  const form = useForm<EventMessageFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { audience: "ALL", recipientIds: [], message: "", pollOptions: [] },
  })
  const audience = useWatch({ control: form.control, name: "audience" })
  const message = useWatch({ control: form.control, name: "message" })

  return (
    <AppForm
      id={formId}
      form={form}
      onSubmit={(values) =>
        onSubmit({
          message: values.message,
          ...(values.pollOptions.length > 0
            ? { pollOptions: values.pollOptions.map((option) => option.label) }
            : {}),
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
        <RecipientsField
          control={form.control}
          recipients={recipients}
          labelId={`${formId}-recipients`}
          isPending={isPending}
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

      <PollFields
        control={form.control}
        isPending={isPending}
      />

      <p className="typo-small text-muted-foreground">{remainingText}</p>
    </AppForm>
  )
}
