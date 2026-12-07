import { useId, useState } from "react"
import { Check, Loader2, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

import type { PartnerSettings } from "@/features/partner/api/partnerSchemas"
import { useUpdatePartnerSettings } from "@/features/partner/hooks/usePartnerMutations"

type PartnerOptInSheetProps = {
  settings: PartnerSettings
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

const SEEN = ["profile", "distance", "groups"] as const
const NEVER = ["home", "skipped"] as const

/**
 * Zapnutí (#302): the consent to be in the deck of others, with what they
 * will and will never see, and the switch for showing the gender.
 */
export function PartnerOptInSheet({ settings, isOpen, onOpenChange }: PartnerOptInSheetProps) {
  const { t } = useTranslation()
  const genderId = useId()
  const [isGenderShown, setIsGenderShown] = useState(settings.showsGender)
  const update = useUpdatePartnerSettings()

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={t("partners.optIn.title")}
      footer={
        <>
          <Button
            type="button"
            className="w-full"
            disabled={update.isPending}
            onClick={() =>
              update.mutate(
                { isEnabled: true, showsGender: isGenderShown && settings.hasGender },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            {update.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("partners.optIn.submit")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => onOpenChange(false)}
          >
            {t("partners.optIn.later")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-1">
        <section className="flex flex-col gap-2">
          <h3 className="typo-label text-muted-foreground">{t("partners.optIn.seen")}</h3>
          <ul className="flex flex-col gap-2">
            {SEEN.map((key) => (
              <li
                key={key}
                className="flex gap-2.5 typo-body text-foreground"
              >
                <Check
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-success"
                />
                {t(`partners.optIn.seenItems.${key}`)}
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="typo-label text-muted-foreground">{t("partners.optIn.never")}</h3>
          <ul className="flex flex-col gap-2">
            {NEVER.map((key) => (
              <li
                key={key}
                className="flex gap-2.5 typo-body text-muted-foreground"
              >
                <X
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0"
                />
                {t(`partners.optIn.neverItems.${key}`)}
              </li>
            ))}
          </ul>
        </section>
        <div className="flex items-center justify-between gap-4 border-y border-border py-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={genderId}>{t("partners.gender.label")}</Label>
            <p className="typo-small text-muted-foreground">
              {settings.hasGender ? t("partners.gender.hint") : t("partners.gender.missing")}
            </p>
          </div>
          <Switch
            id={genderId}
            checked={isGenderShown && settings.hasGender}
            disabled={!settings.hasGender}
            onCheckedChange={setIsGenderShown}
          />
        </div>
        <p className="typo-small text-muted-foreground">{t("partners.optIn.laterNote")}</p>
        {update.isError ? (
          <p
            role="alert"
            className="typo-small text-destructive"
          >
            {t("partners.settingsError")}
          </p>
        ) : null}
      </div>
    </ResponsiveSheet>
  )
}
