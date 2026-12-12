import { useFormContext, useWatch } from "react-hook-form"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"

import { EventPreview } from "@/features/event/components/form/EventPreview"
import { combineDateTime } from "@/features/event/lib/eventDateTime"
import type { EventFormValues } from "@/features/event/lib/eventFormSchema"
import type { ActivityOption } from "@/features/event/lib/eventFormValues"

export function PreviewFromForm({ activities }: { readonly activities: ActivityOption[] }) {
  const { control } = useFormContext<EventFormValues>()
  const [
    activityId,
    title,
    startDate,
    startTime,
    placeName,
    city,
    minParticipants,
    maxParticipants,
    externalOccupiedSpots,
    imageUrl,
  ] = useWatch({
    control,
    name: [
      "activityId",
      "title",
      "startDate",
      "startTime",
      "placeName",
      "city",
      "minParticipants",
      "maxParticipants",
      "externalOccupiedSpots",
      "imageUrl",
    ],
  })
  const activity = activities.find((candidate) => candidate.id === activityId)

  return (
    <EventPreview
      activityIcon={activity?.icon ?? ""}
      title={title.trim()}
      start={combineDateTime(startDate, startTime)}
      place={placeName.trim() || city.trim()}
      taken={externalOccupiedSpots}
      min={minParticipants}
      max={maxParticipants}
      photo={eventPhotoOf(imageUrl)}
    />
  )
}
