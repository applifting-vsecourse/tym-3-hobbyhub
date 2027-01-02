import { z } from "zod"

import type { AddressSuggestion } from "@/lib/addressSuggestions"
import { plain } from "@/lib/text"

/**
 * Where the person lives, as the server keeps it: at least a town with its
 * position; its part, the street and the postal code only when they were picked.
 */
export const homeAddressSchema = z.object({
  street: z.string().nullable(),
  district: z.string().nullable(),
  city: z.string(),
  postalCode: z.string().nullable(),
  country: z.string(),
  latitude: z.number(),
  longitude: z.number(),
})

export type HomeAddress = z.infer<typeof homeAddressSchema>

/** What `AddressSearch` hands back, as a form holds it. */
export const pickedAddressSchema = z.object({
  label: z.string(),
  street: z.string(),
  district: z.string().optional(),
  city: z.string(),
  postalCode: z.string(),
  country: z.string(),
  latitude: z.number(),
  longitude: z.number(),
})

/**
 * One line, like the suggestions: "Sokolovská 12, 186 00 Praha 8, Česko", or
 * "Praha 7, Česko": a part named after its town does not repeat it.
 */
export function homeAddressLine({
  street,
  district,
  city,
  postalCode,
  country,
}: Omit<HomeAddress, "latitude" | "longitude">): string {
  const isTownNamed = district !== null && plain(district).startsWith(plain(city))
  const town = isTownNamed ? null : [postalCode, city].filter(Boolean).join(" ")
  return [street, district, town, country].filter(Boolean).join(", ")
}

/** The picked suggestion as the server takes it. */
export const homeAddressOf = (picked: Omit<AddressSuggestion, "label">): HomeAddress => ({
  street: picked.street || null,
  district: picked.district ?? null,
  city: picked.city,
  postalCode: picked.postalCode || null,
  country: picked.country,
  latitude: picked.latitude,
  longitude: picked.longitude,
})

/** The saved home as the picker shows it. */
export const pickedAddressOf = (address: HomeAddress): AddressSuggestion => ({
  label: homeAddressLine(address),
  street: address.street ?? "",
  ...(address.district ? { district: address.district } : {}),
  city: address.city,
  postalCode: address.postalCode ?? "",
  country: address.country,
  latitude: address.latitude,
  longitude: address.longitude,
})
