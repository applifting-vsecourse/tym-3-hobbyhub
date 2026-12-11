import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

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
import { Textarea } from "@/components/ui/textarea"

import { PARTICIPATION_REQUEST_DECISION_MESSAGE_MAX } from "@/features/participation-request/api/participationRequestSchemas"
import type { RequestDecision } from "@/features/participation-request/components/DecideRequestSheet/requestDecision"

// Characters as the server and the database count them: code points.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    message: z
      .string()
      .trim()
      .refine((message) => charCount(message) <= PARTICIPATION_REQUEST_DECISION_MESSAGE_MAX, {
        message: t("participationRequests.decision.messageTooLong", {
          count: PARTICIPATION_REQUEST_DECISION_MESSAGE_MAX,
        }),
      }),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

type DecideFormProps = {
  formId: string
  decision: RequestDecision
  applicantName: string
  isPending: boolean
  errorMessage: string | null
  onSubmit: (message: string | undefined) => Promise<void>
}

export function DecideForm({
  formId,
  decision,
  applicantName,
  isPending,
  errorMessage,
  onSubmit,
}: DecideFormProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { message: "" },
  })

  return (
    <div className="flex flex-col gap-4 pb-1">
      {/* ADR-0013: a rejection is final for the event. */}
      <p className="rounded-lg bg-muted p-4 typo-body text-foreground">
        {t(`participationRequests.${decision}.text`, { name: applicantName })}
      </p>
      <AppForm
        id={formId}
        form={form}
        onSubmit={(values) => onSubmit(values.message || undefined)}
        className="flex flex-col gap-3"
      >
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("participationRequests.decision.messageLabel")}</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder={t(`participationRequests.${decision}.messagePlaceholder`)}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>{t("participationRequests.decision.messageHint")}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </AppForm>
    </div>
  )
}
