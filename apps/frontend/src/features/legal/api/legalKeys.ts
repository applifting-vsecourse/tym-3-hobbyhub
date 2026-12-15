export type LegalDocumentType = "TERMS" | "PRIVACY"

export const legalKeys = {
  all: () => ["legal-documents"] as const,
  document: (type: LegalDocumentType, version?: string) =>
    [...legalKeys.all(), type, version ?? "current"] as const,
}
