import { api } from "@/lib/api-client"

import {
  profileSchema,
  publicProfileSchema,
  type SaveInterestsInput,
  type UpdateLocationInput,
  type UpdatePrivateDetailsInput,
  type UpdateProfileInput,
} from "@/features/profile/api/profileSchemas"

export const getProfile = async () => profileSchema.parse(await api.get("profile").json())

export const getPublicProfile = async (userId: string) =>
  publicProfileSchema.parse(await api.get(`profile/${encodeURIComponent(userId)}`).json())

export const updateProfile = async (input: UpdateProfileInput) =>
  profileSchema.parse(await api.patch("profile", { json: input }).json())

export const updatePrivateDetails = async (input: UpdatePrivateDetailsInput) =>
  profileSchema.parse(await api.put("profile/private", { json: input }).json())

export const updateInterests = async (input: SaveInterestsInput) =>
  profileSchema.parse(await api.put("profile/activities", { json: input }).json())

export const removeLocation = async () =>
  profileSchema.parse(await api.delete("profile/location").json())

export const updateLocation = async (input: UpdateLocationInput) =>
  profileSchema.parse(await api.put("profile/location", { json: input }).json())
