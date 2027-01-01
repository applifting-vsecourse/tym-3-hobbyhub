import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { notificationKeys } from "@/features/notification/api/notificationKeys"

// ADR-0059: the types with a switch. The server may send more than this
// version of the app knows; those are left out rather than failing the list.
export const switchableTypeSchema = z.enum(["EVENT_PROMOTED"])
export type SwitchableType = z.infer<typeof switchableTypeSchema>

const notificationSettingSchema = z.object({
  type: switchableTypeSchema,
  isEnabled: z.boolean(),
})
export type NotificationSetting = z.infer<typeof notificationSettingSchema>

const notificationSettingsSchema = z
  .array(z.object({ type: z.string(), isEnabled: z.boolean() }))
  .transform((settings) =>
    settings.flatMap((setting) => {
      const known = notificationSettingSchema.safeParse(setting)
      return known.success ? [known.data] : []
    }),
  )

export const notificationSettingsQueryOptions = () =>
  queryOptions({
    queryKey: notificationKeys.settings(),
    queryFn: async () =>
      notificationSettingsSchema.parse(await api.get("notifications/settings").json()),
  })

export async function changeNotificationSetting({
  type,
  isEnabled,
}: NotificationSetting): Promise<NotificationSetting> {
  return notificationSettingSchema.parse(
    await api.put(`notifications/settings/${type}`, { json: { isEnabled } }).json(),
  )
}

/** By the signed token of the link in the e-mail; works without signing in. */
export async function unsubscribe(token: string): Promise<void> {
  await api.post("notifications/unsubscribe", { searchParams: { token } })
}
