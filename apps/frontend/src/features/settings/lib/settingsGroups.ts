import {
  CreditCard,
  FileDown,
  Languages,
  Mail,
  Scale,
  Shield,
  SunMoon,
  UserRound,
} from "lucide-react"

import { ROUTES } from "@/app/routes"

/**
 * The groups of Nastavení in the order they are offered. Deleting the account is
 * in the last one, so it stays apart from everything else.
 */
export const SETTINGS_GROUPS = [
  { id: "account", to: ROUTES.settingsAccount, icon: UserRound },
  { id: "privacy", to: ROUTES.settingsPrivacy, icon: Shield },
  { id: "emails", to: ROUTES.settingsEmails, icon: Mail },
  { id: "language", to: ROUTES.settingsLanguage, icon: Languages },
  { id: "appearance", to: ROUTES.settingsAppearance, icon: SunMoon },
  { id: "payments", to: ROUTES.payments, icon: CreditCard },
  { id: "legal", to: ROUTES.settingsLegal, icon: Scale },
  { id: "data", to: ROUTES.settingsData, icon: FileDown },
] as const

export type SettingsGroupId = (typeof SETTINGS_GROUPS)[number]["id"]

/**
 * The group a page belongs to. On a computer Nastavení opens with the first one
 * beside the list, so its own address counts as that group.
 */
export function settingsGroupForPath(pathname: string): SettingsGroupId | null {
  const path = pathname.replace(/\/+$/, "")
  if (path === ROUTES.settings) return SETTINGS_GROUPS[0].id
  return SETTINGS_GROUPS.find((group) => group.to === path)?.id ?? null
}
