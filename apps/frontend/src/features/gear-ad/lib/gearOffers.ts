import { ballSports } from "@/features/gear-ad/lib/offers/ballSports"
import { dance } from "@/features/gear-ad/lib/offers/dance"
import { fitness } from "@/features/gear-ad/lib/offers/fitness"
import { martialArts } from "@/features/gear-ad/lib/offers/martialArts"
import { outdoor } from "@/features/gear-ad/lib/offers/outdoor"
import { precisionSports } from "@/features/gear-ad/lib/offers/precisionSports"
import { racketSports } from "@/features/gear-ad/lib/offers/racketSports"
import { runningAndCycling } from "@/features/gear-ad/lib/offers/runningAndCycling"
import { waterSports } from "@/features/gear-ad/lib/offers/waterSports"
import { winterSports } from "@/features/gear-ad/lib/offers/winterSports"

/**
 * The gear offered at an event, by `activity.icon`. An activity that is not here
 * has no ad: it needs no gear, or the shop sells none that belongs to it.
 */
const OFFERS = {
  ...ballSports,
  ...racketSports,
  ...fitness,
  ...dance,
  ...runningAndCycling,
  ...outdoor,
  ...waterSports,
  ...winterSports,
  ...martialArts,
  ...precisionSports,
}

export type GearActivity = keyof typeof OFFERS

export const GEAR_ACTIVITIES = Object.keys(OFFERS) as GearActivity[]

export type GearOffer = {
  activity: GearActivity
  /** The shop's whole category for the activity. */
  href: string
  products: readonly (typeof OFFERS)[GearActivity]["products"][number][]
}

const isGearActivity = (icon: string): icon is GearActivity => Object.hasOwn(OFFERS, icon)

/** Null for an activity without an offer, including one the app does not know. */
export const gearOfferOf = (activityIcon: string): GearOffer | null =>
  isGearActivity(activityIcon) ? { activity: activityIcon, ...OFFERS[activityIcon] } : null
