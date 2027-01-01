import { CreditCard, Mail, Shield } from "lucide-react"

import { ROUTES } from "@/app/routes"
import { NavList } from "@/components/hobbyhub/navigation/NavList"
import { SideNav } from "@/components/hobbyhub/navigation/SideNav"

const ITEMS = [
  {
    id: "privacy",
    to: ROUTES.settingsPrivacy,
    icon: Shield,
    title: "Soukromí",
    hint: "Bydliště, přátelé a zablokovaní",
  },
  {
    id: "emails",
    to: ROUTES.settingsEmails,
    icon: Mail,
    title: "E-maily",
    hint: "Které vám budou chodit",
  },
  {
    id: "payments",
    to: ROUTES.payments,
    icon: CreditCard,
    title: "Platby",
    hint: "Karta, historie a potvrzení",
  },
] as const

export function SideNavExample() {
  return (
    <div className="grid gap-8 md:grid-cols-[14rem_minmax(0,24rem)] md:gap-12">
      <SideNav
        label="Ukázka: seznam vedle obsahu"
        items={ITEMS}
        activeId="emails"
      />
      <NavList
        label="Ukázka: seznam na telefonu"
        items={ITEMS}
      />
    </div>
  )
}
