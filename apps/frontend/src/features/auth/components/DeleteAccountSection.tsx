import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { DeleteAccountSheet } from "@/features/auth/components/DeleteAccountSection/DeleteAccountSheet"

/**
 * #307, ADR-0036: "Smazat účet", at once and for good. The sheet first asks
 * the server what stops it (events and groups the person alone organizes),
 * then for the password, or the word SMAZAT from an account that signs in
 * only with Google.
 */
export function DeleteAccountSection() {
  const { t } = useTranslation()
  const headingId = useId()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("account.delete.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("account.delete.description")}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="self-start text-destructive max-md:h-11"
        onClick={() => setIsOpen(true)}
      >
        {t("account.delete.open")}
      </Button>
      {isOpen ? <DeleteAccountSheet onClose={() => setIsOpen(false)} /> : null}
    </section>
  )
}
