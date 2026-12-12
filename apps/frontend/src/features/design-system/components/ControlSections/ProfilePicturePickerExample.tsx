import { useState } from "react"

import {
  ProfilePicturePicker,
  type ProfilePicture,
} from "@/components/hobbyhub/profile/ProfilePicturePicker"

export function ProfilePicturePickerExample() {
  const [picture, setPicture] = useState<ProfilePicture | null>(null)

  return (
    <ProfilePicturePicker
      value={picture}
      onChange={setPicture}
    />
  )
}
