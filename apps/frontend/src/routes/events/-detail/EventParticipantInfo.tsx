import type { ComponentProps } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { ParticipantInfo } from "@/features/event/components/detail/ParticipantInfo"

type ParticipantInfoProps = ComponentProps<typeof ParticipantInfo>

type EventParticipantInfoProps = {
  readonly query: UseQueryResult<ParticipantInfoProps["info"]>
  readonly pin: ParticipantInfoProps["pin"]
}

/** The exact place and the contacts for someone who may see them, once they load. */
export function EventParticipantInfo({ query, pin }: EventParticipantInfoProps) {
  const { t } = useTranslation()

  if (query.isPending) {
    return (
      <div className="flex justify-center py-4">
        <Loader
          variant="seats"
          label={t("events.detail.where.loading")}
        />
      </div>
    )
  }
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("events.detail.where.loadError")}</AlertTitle>
        <AlertDescription className="flex items-center justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            {t("events.list.reload")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <ParticipantInfo
      info={query.data}
      pin={pin}
    />
  )
}
