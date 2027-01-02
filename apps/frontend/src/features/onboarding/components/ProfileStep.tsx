import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import type { AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"
import { avatarPicture, illustrationOf } from "@/components/hobbyhub/profile/PersonAvatar"
import type { ProfilePicture } from "@/components/hobbyhub/profile/profilePhoto"
import { ProfilePictureChoice } from "@/components/hobbyhub/profile/ProfilePictureChoice"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"
import { BIO_MAX_LENGTH } from "@/lib/bio"
import { PhotoError, toWebpDataUrl, type PhotoProblem } from "@/lib/webpImage"

import type { Onboarding, SaveProfileInput } from "@/features/onboarding/api/onboardingSchemas"
import { OnboardingStepLayout } from "@/features/onboarding/components/OnboardingStepLayout"
import { SaveError } from "@/features/onboarding/components/SaveError"
import { StepActions } from "@/features/onboarding/components/StepActions"

// Built per render so validation messages follow the current language.
const createSchema = (t: TFunction) =>
  z.object({
    // Counted in characters, as the server does, not UTF-16 units.
    bio: z
      .string()
      .trim()
      .refine(
        (value) => [...value].length <= BIO_MAX_LENGTH,
        t("onboarding.profile.bioTooLong", { max: BIO_MAX_LENGTH }),
      ),
  })

type ProfileFormValues = z.infer<ReturnType<typeof createSchema>>

/** What the picker shows for the stored picture: an illustration or the photo. */
const pictureOfImage = (image: string): ProfilePicture => {
  const avatar = illustrationOf(image)
  return avatar ? { kind: "avatar", avatar } : { kind: "photo", url: image }
}

/** The stored form of the chosen picture: an illustration's name or a shrunk WebP photo. */
const pictureToImage = async (picture: ProfilePicture): Promise<string> => {
  if (picture.kind === "avatar") return avatarPicture(picture.avatar)
  // A photo saved before is already WebP text; a new one is an object URL.
  return picture.url.startsWith("data:") ? picture.url : toWebpDataUrl(picture.url)
}

type ProfileStepProps = {
  initial: Pick<Onboarding, "bio" | "image">
  /** Chosen from the start for someone without a picture, so the place is never empty. */
  suggestedAvatar: AvatarKind
  isLast: boolean
  isReturningToEvent: boolean
  isSaving: boolean
  hasSaveError: boolean
  onSubmit: (input: SaveProfileInput) => Promise<void>
  onSkipAll: () => void
  onBack?: () => void
  shouldFocusHeading?: boolean
}

export function ProfileStep({
  initial,
  suggestedAvatar,
  isLast,
  isReturningToEvent,
  isSaving,
  hasSaveError,
  onSubmit,
  onSkipAll,
  onBack,
  shouldFocusHeading,
}: ProfileStepProps) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { bio: initial.bio ?? "" },
  })
  // The picture saved before is sent only when it was changed. The suggested
  // one is not saved yet, so it goes even untouched: what is seen is what others get.
  const [picture, setPicture] = useState<ProfilePicture>(() =>
    initial.image ? pictureOfImage(initial.image) : { kind: "avatar", avatar: suggestedAvatar },
  )
  const [isPictureChanged, setIsPictureChanged] = useState(!initial.image)
  const [photoProblem, setPhotoProblem] = useState<PhotoProblem | null>(null)

  useRevalidateOnLanguageChange(form)

  // Whatever was half-done is dropped, so leaving does not ask about it.
  const leaveWith = (action: () => void) => () => {
    form.reset()
    action()
  }

  const submit = async ({ bio }: ProfileFormValues) => {
    setPhotoProblem(null)
    let image: string | undefined
    if (isPictureChanged) {
      try {
        image = await pictureToImage(picture)
      } catch (error) {
        setPhotoProblem(error instanceof PhotoError ? error.problem : "unreadable")
        return
      }
    }
    await onSubmit({ bio: bio || undefined, image })
  }

  return (
    <OnboardingStepLayout
      screen={3}
      title={t("onboarding.profile.title")}
      description={t("onboarding.profile.description")}
      onSkipAll={leaveWith(onSkipAll)}
      isBusy={isSaving}
      shouldFocusHeading={shouldFocusHeading}
    >
      <AppForm
        form={form}
        onSubmit={submit}
        className="flex flex-1 flex-col gap-6"
      >
        <SaveError isVisible={hasSaveError} />

        <ProfilePictureChoice
          value={picture}
          onChange={(next) => {
            setPicture(next)
            setIsPictureChanged(true)
          }}
          label={t("onboarding.profile.pictures")}
        />
        {photoProblem ? (
          <p
            role="alert"
            className="typo-small text-destructive"
          >
            {t(`profile.public.photoProblem.${photoProblem}`)}
          </p>
        ) : null}

        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("onboarding.profile.about")}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t("onboarding.profile.aboutPlaceholder")}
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

        <StepActions
          isSaving={isSaving}
          isLast={isLast}
          isReturningToEvent={isReturningToEvent}
          onSkipAll={leaveWith(onSkipAll)}
          onBack={onBack}
        />
      </AppForm>
    </OnboardingStepLayout>
  )
}
