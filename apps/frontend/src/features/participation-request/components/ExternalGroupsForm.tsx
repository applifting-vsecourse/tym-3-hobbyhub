import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import {
  ExternalGroupsField,
  externalGroupsInputOf,
  externalGroupsSchema,
  externalGroupValuesOf,
  refineExternalGroupsTotal,
} from "@/components/hobbyhub/fields/ExternalGroupsField"
import { ExternalGroupsSummary } from "@/components/hobbyhub/fields/ExternalGroupsSummary"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import { ExternalSpotsRefusedError } from "@/features/participation-request/api/updateExternalSpots"
import { useUpdateExternalSpots } from "@/features/participation-request/hooks/useUpdateExternalSpots"
import type { ManagedEventOverview } from "@/features/participation-request/lib/requestDecision"

type ExternalGroupsFormProps = {
  event: ManagedEventOverview
  /** The event has started or closed: the groups are only shown. */
  isLocked: boolean
  /** Refreshes the event after a save, e.g. its composition. */
  onChange?: () => Promise<unknown>
}

/**
 * Složení lidí mimo aplikaci on the participants page (#320, ADR-0039): the
 * organizers describe the seats outside the app. Only the groups are sent;
 * the form checks them against the number it shows, the server against the
 * number the event has when they are written. Lowering the number below the
 * groups is refused in the counter.
 */
export function ExternalGroupsForm({ event, isLocked, onChange }: ExternalGroupsFormProps) {
  const { t } = useTranslation()
  const { mutateAsync, isPending, error } = useUpdateExternalSpots(event.id, onChange)
  const seats = event.externalOccupied
  const schema = useMemo(
    () =>
      z
        .object({ externalGroups: externalGroupsSchema(t) })
        .superRefine((values, ctx) =>
          refineExternalGroupsTotal(ctx, values.externalGroups, seats, t),
        ),
    [t, seats],
  )
  const form = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { externalGroups: externalGroupValuesOf(event.externalGroups) },
  })
  useRevalidateOnLanguageChange(form)

  if (isLocked) {
    return (
      <div className="flex flex-col gap-2">
        <p className="typo-label-lg text-foreground">{t("events.externalGroups.title")}</p>
        <ExternalGroupsSummary groups={event.externalGroups} />
        <p className="typo-small text-muted-foreground">
          {t("participationRequests.manage.externalGroups.locked")}
        </p>
      </div>
    )
  }

  // Nobody outside the app and nothing described: nothing to say who they are.
  if (seats === 0 && event.externalGroups.length === 0) return null

  return (
    <AppForm
      form={form}
      className="flex flex-col gap-4"
      onSubmit={async (values) => {
        const externalGroups = externalGroupsInputOf(values.externalGroups)
        // Without the number: the server checks the groups against the seats
        // the event has then, so a number changed meanwhile (by a
        // co-organizer, or the counter's delayed save) is never undone.
        await mutateAsync({ externalGroups })
        form.reset({ externalGroups: externalGroupValuesOf(externalGroups) })
        toast.success(t("participationRequests.manage.externalGroups.saved"))
      }}
    >
      <ExternalGroupsField seats={seats} />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ExternalSpotsRefusedError
              ? t(
                  `participationRequests.manage.externalGroups.refused.${error.violations[0] ?? "EXTERNAL_GROUPS_ABOVE_OCCUPIED"}`,
                )
              : t("participationRequests.manage.externalGroups.saveFailed")}
          </AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="submit"
        variant="outline"
        className="self-start"
        disabled={isPending}
      >
        {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        {t("participationRequests.manage.externalGroups.save")}
      </Button>
    </AppForm>
  )
}
