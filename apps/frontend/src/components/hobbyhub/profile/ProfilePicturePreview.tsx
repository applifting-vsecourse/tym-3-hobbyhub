import { UserRound } from "lucide-react"

import { ActivityAvatar } from "@/components/hobbyhub/profile/ActivityAvatar"
import type { ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"

/**
 * The chosen picture as big as on the profile. Decorative: whatever holds it
 * says what it is. Nothing chosen is a quiet person, not a dashed empty seat.
 */
export function ProfilePicturePreview({ picture }: { picture: ProfilePicture | null }) {
  if (picture?.kind === "photo") {
    return (
      <img
        src={picture.url}
        alt=""
        className="size-24 rounded-full object-cover md:size-28"
      />
    )
  }
  if (picture?.kind === "avatar") {
    return (
      <ActivityAvatar
        avatar={picture.avatar}
        size="2xl"
        className="size-24 md:size-28"
      />
    )
  }
  return (
    <span className="inline-flex size-24 items-center justify-center rounded-full bg-muted text-muted-foreground md:size-28">
      <UserRound
        aria-hidden="true"
        className="size-10"
      />
    </span>
  )
}
