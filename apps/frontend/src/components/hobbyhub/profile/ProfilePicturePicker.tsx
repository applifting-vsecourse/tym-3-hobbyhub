import { useId, useState } from "react"
import { Camera, Upload, UserRound } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ActivityAvatar, AVATAR_KINDS } from "@/components/hobbyhub/profile/ActivityAvatar"
import { PROBLEM_KEYS, type ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"
import { ProfilePicturePreview } from "@/components/hobbyhub/profile/ProfilePicturePreview"
import { usePhotoChoice } from "@/components/hobbyhub/profile/usePhotoChoice"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type ProfilePicturePickerProps = {
  value: ProfilePicture | null
  onChange: (value: ProfilePicture | null) => void
  /** Field label; defaults to "Profilový obrázek". */
  label?: string
  /** Small note next to the button, e.g. that the choice is not saved yet. */
  hint?: string
  /**
   * Only the picture, as big as on the profile, with a camera badge: tapping
   * it opens the sheet. For editing a profile in place, where it overlaps the cover.
   */
  isCompact?: boolean
  className?: string
}

/**
 * Profilový obrázek — the chosen picture with a button that opens a sheet (a
 * drawer on phones, a dialog from `md`): our avatars to pick from, or an
 * upload of your own photo.
 */
export function ProfilePicturePicker({
  value,
  onChange,
  label,
  hint,
  isCompact = false,
  className,
}: ProfilePicturePickerProps) {
  const { t } = useTranslation()
  const labelId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const photo = usePhotoChoice(value, (next) => {
    onChange(next)
    setIsOpen(false)
  })

  const choose = (next: ProfilePicture | null) => {
    onChange(next)
    photo.clearProblem()
    setIsOpen(false)
  }

  const regularTrigger = (
    <Button
      type="button"
      variant="outline"
      className="max-md:h-11"
    >
      {value ? t("hobbyhub.profilePicture.change") : t("hobbyhub.profilePicture.choose")}
    </Button>
  )

  const compactTrigger = (
    <button
      type="button"
      aria-label={t("hobbyhub.profilePicture.change")}
      className="relative inline-flex rounded-full ring-4 ring-background outline-none focus-visible:ring-ring"
    >
      <ProfilePicturePreview picture={value} />
      <span
        aria-hidden="true"
        className="absolute right-0 bottom-0 inline-flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
      >
        <Camera className="size-4" />
      </span>
    </button>
  )

  const sheet = (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      // The sheet's own trigger, so focus returns to it when the sheet closes.
      trigger={isCompact ? compactTrigger : regularTrigger}
      title={t("hobbyhub.profilePicture.sheetTitle")}
      description={t("hobbyhub.profilePicture.sheetDescription")}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            className="max-md:h-11"
            onClick={photo.openFiles}
          >
            <Upload className="size-4" />
            {t("hobbyhub.profilePicture.upload")}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="ghost"
              className="max-md:h-11"
              onClick={() => choose(null)}
            >
              {t("hobbyhub.profilePicture.remove")}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <ul className="grid grid-cols-3 gap-3 md:grid-cols-4">
          {AVATAR_KINDS.map((avatar) => {
            const isSelected = value?.kind === "avatar" && value.avatar === avatar
            return (
              <li key={avatar}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => choose({ kind: "avatar", avatar })}
                  className={cn(
                    "flex w-full flex-col items-center gap-1 rounded-lg border p-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                    isSelected
                      ? "border-ring bg-accent text-accent-foreground"
                      : "border-input bg-card text-foreground hover:bg-accent",
                  )}
                >
                  <ActivityAvatar
                    avatar={avatar}
                    size="2xl"
                  />
                  <span className="typo-caption">{t(`hobbyhub.avatars.${avatar}`)}</span>
                </button>
              </li>
            )
          })}
        </ul>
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
    </ResponsiveSheet>
  )

  if (isCompact) return <div className={className}>{sheet}</div>

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p
        id={labelId}
        className="typo-label-lg text-foreground"
      >
        {label ?? t("hobbyhub.profilePicture.label")}
      </p>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex items-center gap-4"
      >
        {value?.kind === "photo" ? (
          <img
            src={value.url}
            alt={t("hobbyhub.profilePicture.chosenPhoto")}
            className="size-14 shrink-0 rounded-full object-cover"
          />
        ) : value?.kind === "avatar" ? (
          <ActivityAvatar
            avatar={value.avatar}
            size="xl"
            alt={t(`hobbyhub.avatars.${value.avatar}`)}
          />
        ) : (
          // Nothing chosen yet: a quiet person, not a dashed empty seat (that
          // one means "a place is free" in the roster).
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UserRound
              aria-hidden="true"
              className="size-6"
            />
            <span className="sr-only">{t("hobbyhub.profilePicture.none")}</span>
          </span>
        )}
        <div className="flex flex-col items-start gap-1">
          {sheet}
          {hint ? <p className="typo-small text-muted-foreground">{hint}</p> : null}
        </div>
      </div>
    </div>
  )
}
