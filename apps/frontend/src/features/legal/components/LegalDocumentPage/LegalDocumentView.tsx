import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { languageOf } from "@/i18n/resources"

import type { LegalDocument } from "@/features/legal/api/legalSchemas"
import { LegalBlockView } from "@/features/legal/components/LegalDocumentPage/LegalBlockView"
import { LegalVersions } from "@/features/legal/components/LegalDocumentPage/LegalVersions"
import { parseLegalText } from "@/features/legal/lib/legalBlocks"
import { formatLegalDate } from "@/features/legal/lib/legalDate"
import type { LegalRoute } from "@/features/legal/lib/legalRoute"

type LegalDocumentViewProps = {
  route: LegalRoute
  document: LegalDocument
}

/** One version of a document: what it is, its text and the other versions. */
export function LegalDocumentView({ route, document }: LegalDocumentViewProps) {
  const { t, i18n } = useTranslation()
  const isCurrent = document.versions[0]?.version === document.version
  const text = languageOf(i18n.resolvedLanguage) === "cs" ? document.contentCs : document.contentEn

  return (
    <>
      <p className="typo-small text-muted-foreground">
        {t(isCurrent ? "legal.validFrom" : "legal.wasValidFrom", {
          version: document.version,
          date: formatLegalDate(document.effectiveFrom, i18n.language),
        })}
      </p>
      {isCurrent ? null : (
        <Alert role="note">
          <AlertDescription>
            <p>{t("legal.olderVersion")}</p>
            <Link
              to={route}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {t("legal.showCurrent")}
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex max-w-prose flex-col gap-4 wrap-anywhere">
        {parseLegalText(text).map((block, index) => (
          <LegalBlockView
            key={index}
            block={block}
          />
        ))}
      </div>
      {document.versions.length > 1 ? (
        <LegalVersions
          route={route}
          versions={document.versions}
          shown={document.version}
        />
      ) : null}
    </>
  )
}
