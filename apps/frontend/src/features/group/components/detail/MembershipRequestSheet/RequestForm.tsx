import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { JoinRequestApplicant } from "@/components/hobbyhub/cards/JoinRequestApplicant"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import {
  MEMBERSHIP_REQUEST_MESSAGE_MAX,
  type ApplicantProfile,
} from "@/features/group/api/membershipRequestSchemas"

// Characters as the server and the database count them: code points, so an
// emoji is one, and a line break is one too. `trim()` is the server's as well.
const charCount = (value: string) => [...value].length

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    message: z
      .string()
      .trim()
      .refine((message) => charCount(message) <= MEMBERSHIP_REQUEST_MESSAGE_MAX, {
        message: t("groups.membershipRequest.form.messageTooLong", {
          count: MEMBERSHIP_REQUEST_MESSAGE_MAX,
        }),
      }),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

type RequestFormProps = {
  formId: string
  applicant: ApplicantProfile
  isPending: boolean
  errorMessage: string | null
  onSubmit: (message: string | undefined) => Promise<void>
}

export function RequestForm({
  formId,
  applicant,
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
      <section className="flex flex-col gap-3 rounded-lg bg-muted p-4">
        <h3 className="typo-small text-muted-foreground">
          {t("groups.membershipRequest.form.adminSees")}
        </h3>
        {/* The same block the admins' list of requests shows. */}
        <JoinRequestApplicant
          name={applicant.name}
          photo={applicant.image}
          hasVerifiedEmail={applicant.hasVerifiedEmail}
          bio={applicant.bio}
        />
        <p className="typo-small text-muted-foreground">
          {t("groups.membershipRequest.form.hiddenDetails")}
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
              <FormLabel>{t("groups.membershipRequest.form.messageLabel")}</FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  placeholder={t("groups.membershipRequest.form.messagePlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </AppForm>
    </div>
  )
}
