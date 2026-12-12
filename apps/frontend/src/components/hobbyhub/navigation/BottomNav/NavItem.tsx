import type { ComponentType, SVGProps } from "react"
import { useTranslation } from "react-i18next"

import DiscoverIcon from "@/assets/ui-icons/nav-discover.svg?react"
import FriendsIcon from "@/assets/ui-icons/nav-friends.svg?react"
import GroupsIcon from "@/assets/ui-icons/nav-groups.svg?react"
import MyEventsIcon from "@/assets/ui-icons/nav-my-events.svg?react"
import { NavLink } from "@/components/NavLink"
import { NAV_TARGETS, type NavPlace } from "@/lib/navigation"
import { cn } from "@/lib/utils"

const ICONS: Record<NavPlace, ComponentType<SVGProps<SVGSVGElement>>> = {
  discover: DiscoverIcon,
  "my-events": MyEventsIcon,
  groups: GroupsIcon,
  friends: FriendsIcon,
}

const NAV_LABELS = {
  discover: "hobbyhub.nav.discover",
  "my-events": "hobbyhub.nav.myEvents",
  groups: "hobbyhub.nav.groups",
  friends: "hobbyhub.nav.friends",
} as const

type NavItemProps = {
  readonly place: NavPlace
  readonly isActive: boolean
  readonly hasDot: boolean
}

export function NavItem({ place, isActive, hasDot }: NavItemProps) {
  const { t } = useTranslation()
  const Icon = ICONS[place]
  const label = t(NAV_LABELS[place])

  return (
    <NavLink
      to={NAV_TARGETS[place]}
      isActive={isActive}
      aria-label={hasDot ? t("hobbyhub.nav.withNewRequests", { label }) : undefined}
      className={cn(
        "relative flex flex-1 flex-col items-center gap-0.5 rounded-md py-2 typo-caption outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span className="relative">
        <Icon
          aria-hidden
          className="size-6"
        />
        {hasDot ? (
          <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-primary" />
        ) : null}
      </span>
      {label}
    </NavLink>
  )
}
