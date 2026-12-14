import type { LandingActivity } from "@/features/landing/api/landingSchemas"

export type ActivityLabel = (activity: LandingActivity) => string
