import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { legalKeys, type LegalDocumentType } from "@/features/legal/api/legalKeys"
import { legalDocumentSchema } from "@/features/legal/api/legalSchemas"

/** #2: the version valid now, or an older one. An unknown version answers 404. */
export const legalDocumentQueryOptions = (type: LegalDocumentType, version?: string) =>
  queryOptions({
    queryKey: legalKeys.document(type, version),
    queryFn: async () =>
      legalDocumentSchema.parse(
        await api
          .get(`legal-documents/${type}`, { searchParams: version ? { version } : {} })
          .json(),
      ),
  })
