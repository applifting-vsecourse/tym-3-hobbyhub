import { useId, useState } from "react"
import { SlidersHorizontal } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { GENDERS, type Gender } from "@/lib/gender"

import type { PartnerSettings } from "@/features/partner/api/partnerSchemas"
import { useUpdatePartnerSettings } from "@/features/partner/hooks/usePartnerMutations"

type PartnerFilterSheetProps = {
  settings: PartnerSettings
  gender: Gender | undefined
  onApply: (gender: Gender | undefined) => void
}

const ALL = "ALL"

/**
 * Filtr: whom to see, by gender only for someone who shows their own
 * (ADR-0044), and one's own visibility: showing the gender, or switching the
 * feature off.
 */
export function PartnerFilterSheet({ settings, gender, onApply }: PartnerFilterSheetProps) {
  const { t } = useTranslation()
  const genderSwitchId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [picked, setPicked] = useState<string>(gender ?? ALL)
  const update = useUpdatePartnerSettings()
  const isLocked = !settings.showsGender

  const open = (isOpening: boolean) => {
    if (isOpening) setPicked(settings.showsGender ? (gender ?? ALL) : ALL)
    setIsOpen(isOpening)
  }

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={open}
      title={t("partners.filter.title")}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={t("partners.filter.button")}
        >
          <SlidersHorizontal aria-hidden />
        </Button>
      }
      footer={
        <Button
          type="button"
          className="w-full"
          onClick={() => {
            onApply(picked === ALL || isLocked ? undefined : (picked as Gender))
            setIsOpen(false)
          }}
        >
          {t("partners.filter.apply")}
        </Button>
      }
    >
      <div className="flex flex-col gap-6 pb-1">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 typo-label-lg text-foreground">{t("partners.filter.who")}</legend>
          <RadioGroup
            value={isLocked ? ALL : picked}
            onValueChange={setPicked}
            className="gap-0"
          >
            {[ALL, ...GENDERS].map((value) => (
              <Label
                key={value}
                className="flex min-h-11 items-center gap-3 border-t border-border last:border-b"
              >
                <RadioGroupItem
                  value={value}
                  disabled={value !== ALL && isLocked}
                />
                {t(`partners.filter.options.${value}`)}
              </Label>
            ))}
          </RadioGroup>
          {isLocked ? (
            <p className="rounded-lg bg-muted p-3 typo-small text-muted-foreground">
              {t("partners.filter.locked")}
            </p>
          ) : null}
        </fieldset>

        <section className="flex flex-col gap-3">
          <h3 className="typo-label-lg text-foreground">{t("partners.filter.visibility")}</h3>
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor={genderSwitchId}>{t("partners.gender.label")}</Label>
              <p className="typo-small text-muted-foreground">
                {settings.hasGender ? t("partners.gender.hint") : t("partners.gender.missing")}
              </p>
            </div>
            <Switch
              id={genderSwitchId}
              checked={settings.showsGender}
              disabled={!settings.hasGender || update.isPending}
              onCheckedChange={(isShown) =>
                update.mutate({ isEnabled: settings.isEnabled, showsGender: isShown })
              }
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={update.isPending}
            onClick={() =>
              update.mutate(
                { isEnabled: false, showsGender: settings.showsGender },
                { onSuccess: () => setIsOpen(false) },
              )
            }
          >
            {t("partners.filter.turnOff")}
          </Button>
          <p className="typo-small text-muted-foreground">{t("partners.filter.turnOffHint")}</p>
          {update.isError ? (
            <p
              role="alert"
              className="typo-small text-destructive"
            >
              {t("partners.settingsError")}
            </p>
          ) : null}
        </section>
      </div>
    </ResponsiveSheet>
  )
}
