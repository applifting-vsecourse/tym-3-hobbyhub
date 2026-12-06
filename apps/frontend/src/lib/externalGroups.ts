import { z } from "zod"

// #320, ADR-0039: groups of people outside the app on an event, such as
// "3× muž, 25 let". Shared by the event form and the participants page; the
// limits mirror the server's (EXTERNAL_GROUP_* in the event domain).
export const EXTERNAL_GROUP_LIMITS = {
  ageMin: 18,
  ageMax: 99,
  countMax: 500,
  groupsMax: 50,
} as const

export const GENDERS = ["MALE", "FEMALE"] as const
export type Gender = (typeof GENDERS)[number]

/** People outside the app the organizer described; age at the event. */
export const externalGroupSchema = z.object({
  gender: z.enum(GENDERS),
  age: z.number(),
  count: z.number(),
})
export type ExternalGroup = z.infer<typeof externalGroupSchema>

/** How many people the groups hold in all. */
export const externalGroupsTotal = (groups: readonly Pick<ExternalGroup, "count">[]) =>
  groups.reduce((total, group) => total + group.count, 0)
