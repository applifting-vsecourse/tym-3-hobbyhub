import type { AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"

/**
 * One of our illustrated avatars, or the person's own photo as an object URL.
 * The pickers only hold the choice; storing a photo is up to the screen.
 */
export type ProfilePicture = { kind: "avatar"; avatar: AvatarKind } | { kind: "photo"; url: string }

/** What a photo may be: JPG or PNG, up to 5 MB. */
export const PROFILE_PHOTO_TYPES = ["image/jpeg", "image/png"] as const
export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024

export type PhotoProblem = "type" | "size"

export const photoProblem = (file: Pick<File, "type" | "size">): PhotoProblem | null => {
  if (!(PROFILE_PHOTO_TYPES as readonly string[]).includes(file.type)) return "type"
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return "size"
  return null
}

export const PROBLEM_KEYS = {
  type: "hobbyhub.profilePicture.errorType",
  size: "hobbyhub.profilePicture.errorSize",
} as const
