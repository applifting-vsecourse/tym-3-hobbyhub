import { useState } from "react"
import { toast } from "sonner"

import type { Reminder } from "@/features/event/api/myEventsSchemas"
import { Reminders } from "@/features/event/components/my-events/Reminders"

const HOUR = 60 * 60_000

const aReminder = (
  kind: Reminder["kind"],
  count: number,
  title: string,
  startAt: Date,
): Reminder => ({
  kind,
  count,
  isPrivate: false,
  isGroupOnly: false,
  canBoost: true,
  event: {
    id: "demo",
    title,
    imageUrl: null,
    startAt,
    endAt: new Date(startAt.getTime() + 2 * HOUR),
    venueType: "PLACE",
    isAddressPublic: true,
    placeName: "Hala Jeseniova",
    district: "Praha 3",
    city: "Praha",
    level: null,
    latitude: null,
    longitude: null,
    approximateRadiusM: null,
    distanceKm: null,
    activity: { id: "demo", name: "Florbal", icon: "florbal" },
    minParticipants: 5,
    maxParticipants: 8,
    takenCount: 3,
    organizerName: "Jana Nováková",
    group: null,
    contributionAmount: null,
    isPromoted: false,
    isTopped: false,
  },
})

const sample = () => {
  const now = new Date()
  const inHours = (hours: number) => new Date(now.getTime() + hours * HOUR)
  return {
    now,
    reminders: [
      aReminder("JOIN_REQUESTS", 3, "Sobotní florbal", inHours(5)),
      aReminder("MISSING_PEOPLE", 2, "Nedělní deskovky", inHours(26)),
      aReminder("FREED_SEAT", 1, "Volejbal pod lampami", inHours(50)),
      aReminder("RATE_ORGANIZER", 1, "Okruh kolem Slap", inHours(-40)),
    ],
  }
}

/** "K vyřízení" in the side column, folded on a phone, and when it did not load, for the design-system page. */
export function RemindersDemo() {
  const [{ now, reminders }] = useState(sample)
  const onInvite = () => toast("Otevře se okno Pozvat lidi")

  return (
    <div className="grid w-full items-start gap-8 md:grid-cols-2">
      {[false, true].map((isFolded) => (
        <Reminders
          key={String(isFolded)}
          reminders={reminders}
          now={now}
          isFolded={isFolded}
          onInvite={onInvite}
        />
      ))}
      <Reminders
        reminders={[]}
        error={new Error("Zkuste to prosím znovu.")}
        onRetry={() => toast("Načte se znovu")}
        now={now}
        isFolded={false}
        onInvite={onInvite}
      />
    </div>
  )
}
