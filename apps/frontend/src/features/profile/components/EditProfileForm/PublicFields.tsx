import { useState } from "react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { ActivityOption } from "@/components/hobbyhub/activity/activityOption"
import { NicknameAvailabilityHint } from "@/components/hobbyhub/profile/NicknameAvailabilityHint"
import { OverCover } from "@/components/hobbyhub/profile/OverCover"
import { ProfileCoverPicker } from "@/components/hobbyhub/profile/ProfileCoverPicker"
import type { ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"
import { ProfilePicturePicker } from "@/components/hobbyhub/profile/ProfilePicturePicker"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { NicknameAvailability } from "@/hooks/useNicknameAvailability"
import { BIO_MAX_LENGTH } from "@/lib/bio"
import { NICKNAME_MAX_LENGTH } from "@/lib/nickname"
import { PhotoError, toWebpDataUrl, type PhotoProblem } from "@/lib/webpImage"

import type { EditProfileValues } from "@/features/profile/lib/editProfile"
import { firstSportIcon } from "@/features/profile/lib/firstSport"
import type { GoldCoversSlot } from "@/features/profile/lib/goldCovers"
import { imageOfAvatar, pictureOf } from "@/features/profile/lib/profilePicture"

/**
 * Vzhled profilu — edited where it is seen: the cover with the picture over its
 * edge, as on the profile, then the nickname and the bio under them.
 */
export function PublicFields({
  activities,
  nicknameChangeableFrom,
  nicknameAvailability,
  goldCovers,
}: {
  activities: ActivityOption[]
  /** Set while the last change of the nickname is under 30 days old. */
  nicknameChangeableFrom: Date | null
  nicknameAvailability: NicknameAvailability
  goldCovers?: GoldCoversSlot
}) {
  const { t, i18n } = useTranslation()
  const form = useFormContext<EditProfileValues>()
  const selection = useWatch({ control: form.control, name: "selection" })
  // With no cover chosen, the first sport picked decides which one is shown.
  const firstIcon = firstSportIcon(
    activities.filter((activity) => selection.some((item) => item.activityId === activity.id)),
  )
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const [photoProblem, setPhotoProblem] = useState<PhotoProblem | null>(null)

  const choosePicture = async (picture: ProfilePicture | null) => {
    setPhotoProblem(null)
    const options = { shouldDirty: true }
    if (!picture) return form.setValue("image", null, options)
    if (picture.kind === "avatar") {
      return form.setValue("image", imageOfAvatar(picture.avatar), options)
    }
    try {
      form.setValue("image", await toWebpDataUrl(picture.url), options)
    } catch (error) {
      setPhotoProblem(error instanceof PhotoError ? error.problem : "unreadable")
    } finally {
      URL.revokeObjectURL(picture.url)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col">
        <FormField
          control={form.control}
          name="cover"
          render={({ field }) => (
            <ProfileCoverPicker
              isCompact
              value={field.value}
              firstActivityIcon={firstIcon}
              onChange={(cover) => form.setValue("cover", cover, { shouldDirty: true })}
              gold={
                goldCovers && {
                  isUnlocked: goldCovers.isUnlocked,
                  onUnlock: () => setIsOfferOpen(true),
                }
              }
              isInitiallyOpen={goldCovers?.isPickerOpen}
            />
          )}
        />
        {goldCovers?.renderOffer({
          isOpen: isOfferOpen,
          onOpenChange: setIsOfferOpen,
        })}
        <OverCover
          avatarSize="2xl"
          className="flex flex-col gap-2 px-4 md:px-6"
        >
          <FormField
            control={form.control}
            name="image"
            render={({ field }) => (
              <ProfilePicturePicker
                isCompact
                value={pictureOf(field.value)}
                onChange={(picture) => void choosePicture(picture)}
                className="self-start"
              />
            )}
          />
        </OverCover>
        {photoProblem ? (
          <p
            role="alert"
            className="mt-2 typo-small text-destructive"
          >
            {t(`profile.public.photoProblem.${photoProblem}`)}
          </p>
        ) : null}
        <p className="mt-2 typo-small text-muted-foreground">{t("profile.public.mediaHint")}</p>
      </div>

      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("profile.public.name")}</FormLabel>
            <FormControl>
              <Input
                autoComplete="nickname"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={NICKNAME_MAX_LENGTH}
                // Changed at most once in 30 days; until then it stays.
                readOnly={nicknameChangeableFrom !== null}
                {...field}
              />
            </FormControl>
            <FormDescription>
              {nicknameChangeableFrom
                ? t("profile.public.nicknameLocked", {
                    date: new Intl.DateTimeFormat(i18n.language, { dateStyle: "long" }).format(
                      nicknameChangeableFrom,
                    ),
                  })
                : `${t("nickname.hint")} ${t("profile.public.nicknameChangeHint")}`}
            </FormDescription>
            <FormMessage />
            <NicknameAvailabilityHint availability={nicknameAvailability} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="bio"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("onboarding.profile.bio")}</FormLabel>
            <FormControl>
              <Textarea
                placeholder={t("onboarding.profile.bioPlaceholder")}
                {...field}
              />
            </FormControl>
            <p className="typo-small text-muted-foreground">
              {t("onboarding.profile.bioCount", {
                length: [...field.value].length,
                max: BIO_MAX_LENGTH,
              })}
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
