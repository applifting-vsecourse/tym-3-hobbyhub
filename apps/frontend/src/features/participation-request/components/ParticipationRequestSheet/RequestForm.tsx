import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { JoinRequestApplicant } from "@/components/hobbyhub/cards/JoinRequestApplicant"
import { SafetyLink } from "@/components/hobbyhub/SafetyLink"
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

import {
  PARTICIPATION_REQUEST_MESSAGE_MAX,
  type ApplicantProfile,
  type ApprovalMode,
} from "@/features/participation-request/api/participationRequestSchemas"
import {
  RequestedEventRow,
  type RequestedEvent,
} from "@/features/participation-request/components/RequestedEventRow"

// Characters as the server and the database count them: code points, so an
// emoji is one, and a line break is one too. `trim()` is the server's as well.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    message: z
      .string()
      .trim()
      .refine((message) => charCount(message) <= PARTICIPATION_REQUEST_MESSAGE_MAX, {
        message: t("participationRequests.form.messageTooLong", {
          count: PARTICIPATION_REQUEST_MESSAGE_MAX,
        }),
      }),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

type RequestFormProps = {
  formId: string
  event: RequestedEvent
  applicant: ApplicantProfile
  approvalMode: ApprovalMode
  /** ADR-0051: the event is full, so sending makes a substitute. */
  willBeSubstitute?: boolean
  isPending: boolean
  errorMessage: string | null
  onSubmit: (message: string | undefined) => Promise<void>
}

export function RequestForm({
  formId,
  event,
  applicant,
  approvalMode,
  willBeSubstitute = false,
  isPending,
  errorMessage,
  onSubmit,
}: RequestFormProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { message: "" },
  })

  return (
    <div className="flex flex-col gap-4 pb-1">
      <div className="rounded-lg border border-border px-4">
        <RequestedEventRow event={event} />
      </div>

      <section className="flex flex-col gap-3 rounded-lg bg-muted p-4">
        <h3 className="typo-small text-muted-foreground">
          {t("participationRequests.form.organizerSees")}
        </h3>
        {/* The same block the organizer's list shows. */}
        <JoinRequestApplicant
          name={applicant.name}
          photo={applicant.image}
          hasVerifiedEmail={applicant.hasVerifiedEmail}
          bio={applicant.bio}
        />
        <p className="typo-small text-muted-foreground">
          {t("participationRequests.form.hiddenDetails")}
        </p>
      </section>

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
              <FormLabel>{t("participationRequests.form.messageLabel")}</FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  placeholder={t("participationRequests.form.messagePlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              {/* One message with the request; anything else is
                  arranged through the organizer's contact — after
                  approval, or straight away when seats are automatic. */}
              <FormDescription>
                {t(
                  approvalMode === "AUTOMATIC"
                    ? "participationRequests.form.messageHintAutomatic"
                    : "participationRequests.form.messageHint",
                )}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <p className="typo-small text-muted-foreground">
          {t(
            approvalMode === "AUTOMATIC"
              ? `participationRequests.form.noteAutomatic${willBeSubstitute ? "Substitute" : ""}`
              : `participationRequests.form.note${willBeSubstitute ? "Substitute" : ""}`,
          )}
        </p>
        {/* The rule for cancelling, before the person commits. */}
        <p className="typo-small text-muted-foreground">{t("participationRequests.cancelRule")}</p>
        <SafetyLink isInNewTab />
      </AppForm>
    </div>
  )
}
