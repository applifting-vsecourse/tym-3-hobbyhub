import { useTranslation } from "react-i18next"

import { HeaderNavLink } from "@/components/Header/HeaderNavLink"
import { NAV_TARGETS, navPlacesFor, type NavPlace, type NavSection } from "@/lib/navigation"
import { cn } from "@/lib/utils"

type HeaderNavProps = {
  active: NavSection | null
  /** A visitor gets the public places only. */
  isSignedIn: boolean
  /** `lg` on the white bar of the landing page's header. */
  size?: "md" | "lg"
}

const LABELS: Record<NavPlace, string> = {
  discover: "hobbyhub.nav.discover",
  "my-events": "hobbyhub.nav.myEvents",
  groups: "hobbyhub.nav.groups",
  friends: "hobbyhub.nav.friends",
}

// Desktop only: on phones the same places are in the BottomNav. Profile is in
// the avatar menu. The logo already links home.
export function HeaderNav({ active, isSignedIn, size = "md" }: HeaderNavProps) {
  const { t } = useTranslation()
  const places = navPlacesFor(isSignedIn)

  return (
    <nav
      aria-label={t("hobbyhub.nav.label")}
      className={cn(
        "hidden items-center md:flex",
        size === "lg" ? "gap-4 lg:gap-6" : "gap-1 md:mr-2",
      )}
    >
      {places.map((place) => (
        <HeaderNavLink
          key={place}
          to={NAV_TARGETS[place]}
          isActive={active === place}
          size={size}
        >
          {t(LABELS[place])}
        </HeaderNavLink>
      ))}
    </nav>
  )
}
