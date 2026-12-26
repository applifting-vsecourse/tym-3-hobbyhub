import { Plus, Trash2 } from "lucide-react"
import { useFieldArray, type Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { POLL_MAX_OPTIONS, POLL_MIN_OPTIONS } from "@/features/event-message/api/boardSchemas"
import type { EventMessageFormValues } from "@/features/event-message/lib/eventMessageFormSchema"

type PollFieldsProps = {
  control: Control<EventMessageFormValues>
  isPending: boolean
}

const emptyOption = () => ({ label: "" })

/** The answers of a poll; the message is its question. */
export function PollFields({ control, isPending }: PollFieldsProps) {
  const { t } = useTranslation()
  const { fields, append, remove, replace } = useFieldArray({ control, name: "pollOptions" })

  if (fields.length === 0) {
    return (
      <Button
        type="button"
        variant="outline"
        className="max-md:h-11"
        disabled={isPending}
        onClick={() => replace(Array.from({ length: POLL_MIN_OPTIONS }, emptyOption))}
      >
        <Plus aria-hidden />
        {t("eventMessage.poll.add")}
      </Button>
    )
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 typo-label-lg text-foreground">
        {t("eventMessage.poll.legend")}
      </legend>
      {fields.map((field, index) => (
        <FormField
          key={field.id}
          control={control}
          name={`pollOptions.${index}.label`}
          render={({ field: input }) => (
            <FormItem>
              <div className="flex items-center gap-2">
                <FormControl>
                  <Input
                    aria-label={t("eventMessage.poll.option", { number: index + 1 })}
                    placeholder={t("eventMessage.poll.option", { number: index + 1 })}
                    disabled={isPending}
                    {...input}
                  />
                </FormControl>
                {fields.length > POLL_MIN_OPTIONS ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="max-md:size-11"
                    aria-label={t("eventMessage.poll.removeOption", { number: index + 1 })}
                    disabled={isPending}
                    onClick={() => remove(index)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                ) : null}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
      <div className="flex flex-wrap gap-2">
        {fields.length < POLL_MAX_OPTIONS ? (
          <Button
            type="button"
            variant="outline"
            className="max-md:h-11"
            disabled={isPending}
            onClick={() => append(emptyOption())}
          >
            <Plus aria-hidden />
            {t("eventMessage.poll.addOption")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="max-md:h-11"
          disabled={isPending}
          onClick={() => replace([])}
        >
          {t("eventMessage.poll.remove")}
        </Button>
      </div>
    </fieldset>
  )
}
