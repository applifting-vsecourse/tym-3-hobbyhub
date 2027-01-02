import { useState } from "react"

import type { ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"
import { ProfilePictureChoice } from "@/components/hobbyhub/profile/ProfilePictureChoice"

export function ProfilePictureChoiceExample() {
  const [picture, setPicture] = useState<ProfilePicture>({ kind: "avatar", avatar: "fotbalista" })

  return (
    <ProfilePictureChoice
      value={picture}
      onChange={setPicture}
      label="Obrázek"
    />
  )
}
