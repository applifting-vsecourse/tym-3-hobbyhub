import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { Checkbox } from "@/components/ui/checkbox"
import { FormField, FormItem, FormMessage } from "@/components/ui/form"
import { Label } from "@/components/ui/label"

import type { MessageRecipient } from "@/features/event-message/api/eventMessageSchemas"
import type { EventMessageFormValues } from "@/features/event-message/lib/eventMessageFormSchema"

type RecipientsFieldProps = {
  control: Control<EventMessageFormValues>
  recipients: MessageRecipient[]
  labelId: string
  isPending: boolean
}

/** Whom of the approved participants the message is for. */
export function RecipientsField({ control, recipients, labelId, isPending }: RecipientsFieldProps) {
  const { t } = useTranslation()

  return (
    <FormField
      control={control}
      name="recipientIds"
      render={({ field }) => (
        <FormItem className="gap-2">
          <p
            id={labelId}
            className="typo-label-lg text-foreground"
          >
            {t("eventMessage.recipientsLabel")}
          </p>
          <ul
            aria-labelledby={labelId}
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
  )
}
