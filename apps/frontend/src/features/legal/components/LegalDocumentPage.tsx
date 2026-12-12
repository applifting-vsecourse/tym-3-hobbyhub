import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { HTTPError } from "ky"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { legalDocumentQueryOptions } from "@/features/legal/api/legalDocumentQueryOptions"
import type { LegalDocumentType } from "@/features/legal/api/legalKeys"
import { LegalDocumentView } from "@/features/legal/components/LegalDocumentPage/LegalDocumentView"
import type { LegalRoute } from "@/features/legal/lib/legalRoute"

type LegalDocumentPageProps = {
  type: LegalDocumentType
  title: string
  /** The page's own address, for the links between versions. */
  route: LegalRoute
  /** An older version; without it the one valid now. */
  version?: string
}

/** #2, ADR-0047: the terms of use or the privacy policy, open to everyone. */
export function LegalDocumentPage({ type, title, route, version }: LegalDocumentPageProps) {
  const { t } = useTranslation()
  const query = useQuery(legalDocumentQueryOptions(type, version))
  const isUnknownVersion =
    version !== undefined && query.error instanceof HTTPError && query.error.response.status === 404

  return (
    <div className="flex flex-col gap-6">
      <h1 className="typo-h1 text-foreground">{title}</h1>
      {query.data ? (
        <LegalDocumentView
          route={route}
          document={query.data}
        />
      ) : query.isPending ? (
        <Loader
          variant="player"
          label={t("legal.loading")}
        />
      ) : isUnknownVersion ? (
        <div className="flex flex-col items-start gap-3">
          <p className="typo-body text-muted-foreground">{t("legal.versionNotFound")}</p>
          <Button
            asChild
            variant="outline"
          >
            <Link to={route}>{t("legal.showCurrent")}</Link>
          </Button>
        </div>
      ) : (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("legal.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("legal.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
