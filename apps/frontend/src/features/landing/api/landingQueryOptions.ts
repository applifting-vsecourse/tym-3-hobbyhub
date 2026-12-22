import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { landingKeys } from "@/lib/landing-keys"

import { landingSchema } from "@/features/landing/api/landingSchemas"

/** The events of the landing page; `city` is the visitor's pick for "Ve tvém okolí". */
export const landingQueryOptions = (viewerId: string | null, city: string | null) =>
  queryOptions({
    queryKey: landingKeys.page(viewerId, city),
    queryFn: async () => {
      const searchParams = city ? { city } : undefined
      return landingSchema.parse(await api.get("landing", { searchParams }).json())
    },
  })
