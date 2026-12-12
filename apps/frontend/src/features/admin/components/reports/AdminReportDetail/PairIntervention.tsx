import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import type { AdminReportDetail as Detail } from "@/features/admin/api/reportSchemas"
import { useBlockUser } from "@/features/admin/api/userBlockMutations"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { BlockUserSheet } from "@/features/admin/components/users/BlockUserSheet"

/**
 * #239 from a report about a person: block the reporter and the reported
 * from each other. Neither of them learns of it.
 */
export function PairIntervention({ report }: { report: Detail }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const block = useBlockUser(report.reporter.id)

  return (
    <AdminSection title={t("admin.reports.intervention.pairTitle")}>
      <p className="typo-body text-muted-foreground">
        {t("admin.reports.intervention.pairText", {
          reporter: report.reporter.name,
          target: report.target.name,
        })}
      </p>
      <div>
        <Button
          variant="outline"
          onClick={() => {
            block.reset()
            setIsOpen(true)
          }}
        >
          {t("admin.reports.intervention.blockPair")}
        </Button>
      </div>
      <BlockUserSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        user={report.reporter}
        otherUser={{ id: report.target.id, name: report.target.name }}
        isPending={block.isPending}
        error={block.error}
        onSubmit={async (values) => {
          await block.mutateAsync(values)
          setIsOpen(false)
          toast.success(t("admin.blocks.blocked"))
        }}
      />
    </AdminSection>
  )
}
