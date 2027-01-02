import { useEffect, useRef, useState, type ChangeEvent } from "react"

import {
  photoProblem,
  PROFILE_PHOTO_TYPES,
  type PhotoProblem,
  type ProfilePicture,
} from "@/components/hobbyhub/profile/profilePhoto"

/**
 * Choosing one's own photo from the device: the hidden file input, why a file
 * was refused, and releasing the object URL of a photo that is no longer chosen.
 */
export function usePhotoChoice(
  value: ProfilePicture | null,
  onChoose: (photo: ProfilePicture) => void,
) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<PhotoProblem | null>(null)

  // An object URL is released once the photo is replaced or the picker goes.
  const photoUrl = value?.kind === "photo" ? value.url : null
  useEffect(() => {
    if (!photoUrl) return
    return () => URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  const chooseFile = (file: File) => {
    const found = photoProblem(file)
    setProblem(found)
    if (!found) onChoose({ kind: "photo", url: URL.createObjectURL(file) })
  }

  return {
    problem,
    clearProblem: () => setProblem(null),
    openFiles: () => inputRef.current?.click(),
    /** For an `<input>` the button above opens; its label is the screen's. */
    inputProps: {
      ref: inputRef,
      type: "file",
      accept: PROFILE_PHOTO_TYPES.join(","),
      className: "sr-only",
      tabIndex: -1,
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        if (file) chooseFile(file)
        // The same file can be chosen again after a refusal.
        event.target.value = ""
      },
    },
  } as const
}
