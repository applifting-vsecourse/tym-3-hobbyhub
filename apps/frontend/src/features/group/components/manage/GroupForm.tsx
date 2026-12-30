import { useMemo, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { AppForm } from "@/components/form/AppForm"
import { FloatingActionBar } from "@/components/form/FloatingActionBar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import type { CreateGroupInput } from "@/features/group/api/groupSchemas"
import { GroupActivityField } from "@/features/group/components/manage/GroupForm/GroupActivityField"
import { GroupApprovalField } from "@/features/group/components/manage/GroupForm/GroupApprovalField"
import { GroupMeetingDaysField } from "@/features/group/components/manage/GroupForm/GroupMeetingDaysField"
import { GroupPlaceField } from "@/features/group/components/manage/GroupForm/GroupPlaceField"
import { useRestoredGroup } from "@/features/group/components/manage/GroupForm/useRestoredGroup"
import {
  createSchema,
  defaultValues,
  toInput,
  type ActivityOption,
  type GroupFormValues,
} from "@/features/group/lib/groupFormValues"

type GroupFormProps = {
  /** Already translated; the form sorts them by label. */
  readonly activities: ActivityOption[]
  readonly isActivitiesLoading: boolean
  readonly isActivitiesError: boolean
  readonly onRetryActivities: () => void
  readonly isSubmitting: boolean
  readonly errorMessage?: string | null
  readonly onSubmit: (values: CreateGroupInput) => void | Promise<void>
  /** The values of a group being changed; a new group starts empty. */
  readonly initialValues?: Partial<GroupFormValues>
  /** Wording of the submit button; "Vytvořit skupinu" by default. */
  readonly submitLabel?: string
  /** A new group as it was typed before leaving to pay for premium. */
  readonly restoredDraft?: unknown
  /**
   * What premium has to say over the form, brought by the page; the typed group
   * goes along to the payment and back.
   */
  readonly premiumNotice?: (draft: { getDraft: () => unknown; onLeave: () => void }) => ReactNode
}

export function GroupForm({
  activities,
  isActivitiesLoading,
  isActivitiesError,
  onRetryActivities,
  isSubmitting,
  errorMessage,
  onSubmit,
  initialValues,
  submitLabel,
  restoredDraft,
  premiumNotice,
}: GroupFormProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<GroupFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...defaultValues, ...initialValues },
  })
  useRevalidateOnLanguageChange(form)
  useRestoredGroup(form, restoredDraft)

  return (
    <AppForm
      form={form}
      onSubmit={(values) => onSubmit(toInput(values))}
      // Room for the submit bar fixed to the bottom on phones.
      className="space-y-4 pb-action-bar md:pb-0"
    >
      {premiumNotice?.({
        getDraft: () => form.getValues(),
        // Leaving for the gateway loses nothing, so the form does not ask.
        onLeave: () => form.reset(form.getValues()),
      })}
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("groups.fields.name")}</FormLabel>
            <FormControl>
              <Input
                placeholder={t("groups.placeholders.name")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <GroupActivityField
        activities={activities}
        isLoading={isActivitiesLoading}
        isError={isActivitiesError}
        onRetry={onRetryActivities}
      />

      <GroupPlaceField />

      <GroupApprovalField />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("groups.fields.description")}</FormLabel>
            <FormControl>
              <Textarea
                rows={4}
                placeholder={t("groups.placeholders.description")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="tagline"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("groups.fields.tagline")}</FormLabel>
            <FormControl>
              <Input
                placeholder={t("groups.placeholders.tagline")}
                {...field}
              />
            </FormControl>
            <p className="typo-small text-muted-foreground">{t("groups.form.taglineHint")}</p>
            <FormMessage />
          </FormItem>
        )}
      />

      <GroupMeetingDaysField />

      <FormField
        control={form.control}
        name="usualSchedule"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("groups.fields.usualSchedule")}</FormLabel>
            <FormControl>
              <Input
                placeholder={t("groups.placeholders.usualSchedule")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/*
        On phones the action sits at the bottom of the screen, as in the
        wireframe, above the BottomNav and under it (z-40) so its raised
        "Přidat akci" stays on top.
      */}
      <FloatingActionBar className="fixed inset-x-0 bottom-0 z-30 bg-background px-4 pt-3 pb-above-bottom-nav md:static md:z-auto md:mt-8 md:flex md:justify-end md:p-0">
        <Button
          type="submit"
          size="lg"
          className="w-full md:w-auto"
          disabled={isSubmitting}
        >
          {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
          {submitLabel ?? t("groups.form.submit")}
        </Button>
      </FloatingActionBar>
    </AppForm>
  )
}
