import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import type { MembershipDecisionKind } from "@/features/group/api/membershipRequestMutations"
import { MEMBERSHIP_DECISION_MESSAGE_MAX } from "@/features/group/api/membershipRequestSchemas"

// Characters as the server and the database count them (code points).
const charCount = (value: string) => [...value].length

const createSchema = (t: TFunction) =>
  z.object({
    message: z
      .string()
      .trim()
      .refine((message) => charCount(message) <= MEMBERSHIP_DECISION_MESSAGE_MAX, {
        message: t("groups.manage.decision.messageTooLong", {
          count: MEMBERSHIP_DECISION_MESSAGE_MAX,
        }),
      }),
  })

type FormValues = z.infer<ReturnType<typeof createSchema>>

type DecideFormProps = {
  formId: string
  decision: MembershipDecisionKind
  applicantName: string
  isPending: boolean
  onSubmit: (message: string | undefined) => Promise<void>
}

export function DecideForm({
  formId,
  decision,
  applicantName,
  isPending,
  onSubmit,
}: DecideFormProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { message: "" },
  })

  return (
    <AppForm
      id={formId}
      form={form}
      onSubmit={(values) => onSubmit(values.message || undefined)}
      className="flex flex-col gap-4 pb-1"
    >
      <p className="typo-body text-foreground">
        {t(`groups.manage.${decision}.text`, { name: applicantName })}
      </p>
      <FormField
        control={form.control}
        name="message"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("groups.manage.decision.messageLabel")}</FormLabel>
            <FormControl>
              <Textarea
                rows={3}
                placeholder={t(`groups.manage.${decision}.messagePlaceholder`)}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormDescription>{t("groups.manage.decision.messageHint")}</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </AppForm>
  )
}
