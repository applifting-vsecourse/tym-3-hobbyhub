import { z } from "zod"

import { inviteSearchSchema } from "@/lib/eventInvite"

/**
 * What the address of an event detail may carry: the invite link of a private
 * event; `top` offers topping right after the event was created; `checkout` is
 * the signed result the payment gateway sends the user back with after paying
 * for a topping; `pay=promotion` says it paid for a promotion instead.
 */
export const eventDetailSearchSchema = inviteSearchSchema.extend({
  top: z.boolean().optional(),
  checkout: z.string().optional(),
  pay: z.enum(["promotion"]).optional(),
})
