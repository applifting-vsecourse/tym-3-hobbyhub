import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import { paymentPageSchema, type PaymentFilter } from "@/features/premium/api/premiumSchemas"

// ADR-0058: always the session's own payments.

/** How many the page of premium shows before the way to all of them. */
const RECENT_COUNT = 3

const getPayments = async (searchParams: Record<string, string>) =>
  paymentPageSchema.parse(await api.get("subscription/payments", { searchParams }).json())

export const recentPaymentsQueryOptions = () =>
  queryOptions({
    queryKey: premiumKeys.recentPayments(),
    queryFn: () => getPayments({ limit: String(RECENT_COUNT) }),
  })

/** All the payments of a filter, a page at a time (the server sets the size). */
export const paymentHistoryQueryOptions = ({ kind, year }: PaymentFilter) =>
  infiniteQueryOptions({
    queryKey: premiumKeys.paymentHistory({ kind, year }),
    queryFn: ({ pageParam }) =>
      getPayments({
        ...(kind ? { kind: kind.toUpperCase() } : {}),
        ...(year ? { year: String(year) } : {}),
        offset: String(pageParam),
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastPageParam) => {
      const next = lastPageParam + lastPage.items.length
      return next < lastPage.total && lastPage.items.length > 0 ? next : undefined
    },
    // The filters stay in place while another list loads.
    placeholderData: keepPreviousData,
  })

/** The confirmation of a paid payment, a PDF. */
export const downloadReceipt = async (paymentId: string) =>
  api.get(`subscription/payments/${paymentId}/receipt`).blob()
