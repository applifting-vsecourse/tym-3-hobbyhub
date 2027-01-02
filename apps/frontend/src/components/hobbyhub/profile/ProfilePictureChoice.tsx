import { Upload } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ActivityAvatar, AVATAR_KINDS } from "@/components/hobbyhub/profile/ActivityAvatar"
import { PROBLEM_KEYS, type ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"
import { ProfilePicturePreview } from "@/components/hobbyhub/profile/ProfilePicturePreview"
import { usePhotoChoice } from "@/components/hobbyhub/profile/usePhotoChoice"
import { Button } from "@/components/ui/button"

type ProfilePictureChoiceProps = {
  value: ProfilePicture
  onChange: (value: ProfilePicture) => void
  /** Names the group of pictures for a screen reader. */
  label: string
}

/**
 * Výběr obrázku na jedno klepnutí — every avatar on the page at once and the
 * chosen one big above them, for the onboarding. One is always chosen; taking
 * the picture away belongs to the profile. Where the picture is one field of
 * many, use `ProfilePicturePicker`.
 */
export function ProfilePictureChoice({ value, onChange, label }: ProfilePictureChoiceProps) {
  const { t } = useTranslation()
  const photo = usePhotoChoice(value, onChange)

  return (
    <div className="flex flex-col items-center gap-6">
      <ProfilePicturePreview picture={value} />
      <div
        role="group"
        aria-label={label}
        className="grid grid-cols-6 gap-2 md:gap-3"
      >
        {AVATAR_KINDS.map((avatar) => {
          const isChosen = value.kind === "avatar" && value.avatar === avatar
          return (
            <button
              key={avatar}
              type="button"
              aria-pressed={isChosen}
              aria-label={t(`hobbyhub.avatars.${avatar}`)}
              onClick={() => {
                photo.clearProblem()
                onChange({ kind: "avatar", avatar })
              }}
              className="size-12 rounded-full ring-offset-2 ring-offset-background outline-none focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:ring-[3px] aria-pressed:ring-primary"
            >
              <ActivityAvatar
                avatar={avatar}
                isFluid
              />
            </button>
          )
        })}
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full md:w-auto"
        onClick={photo.openFiles}
      >
        <Upload className="size-4" />
        {t("hobbyhub.profilePicture.upload")}
      </Button>
      <input
        {...photo.inputProps}
        aria-label={t("hobbyhub.profilePicture.upload")}
      />
      {photo.problem ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t(PROBLEM_KEYS[photo.problem])}
        </p>
      ) : null}
    </div>
  )
}
