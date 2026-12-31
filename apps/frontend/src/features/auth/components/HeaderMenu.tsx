import { Link } from "@tanstack/react-router"
import { Crown, LogOut, Settings } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import ProfileIcon from "@/assets/ui-icons/nav-profile.svg?react"
import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { useSession } from "@/features/auth/hooks/useSession"
import { useSignOut } from "@/features/auth/hooks/useSignOut"

type HeaderMenuProps = {
  /** How a visitor's "Přihlásit se" looks: a plain link in the header of the landing page. */
  signInLook?: "button" | "link"
  /** The signed-in person has premium: the gold badge on their avatar. */
  isPremium?: boolean
}

export function HeaderMenu({ signInLook = "button", isPremium = false }: HeaderMenuProps) {
  const { user } = useSession()
  const signOut = useSignOut()
  const { t } = useTranslation()

  if (!user && signInLook === "link") {
    return (
      <Link
        to={ROUTES.login}
        className="flex min-h-11 items-center rounded-md typo-label-lg whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        {t("header.signIn")}
      </Link>
    )
  }
  if (!user) {
    return (
      <Button
        asChild
        size="sm"
        // Outline at every width: the screen's one primary action is its own, not signing in.
        variant="outline"
      >
        <Link to={ROUTES.login}>{t("header.signIn")}</Link>
      </Button>
    )
  }

  const initials = user.name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t(isPremium ? "header.userMenuPremium" : "header.userMenu")}
          className="rounded-full"
        >
          <PremiumAvatar
            isPremium={isPremium}
            size="sm"
          >
            <Avatar className="size-8">
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          </PremiumAvatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48"
      >
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="text-sm leading-none font-medium">{user.name}</span>
            <span className="mt-1 truncate text-xs text-muted-foreground">{user.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={ROUTES.profile}>
            <ProfileIcon
              aria-hidden
              className="size-4"
            />
            {t("header.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={ROUTES.premium}>
            <Crown
              aria-hidden
              className="size-4"
            />
            {t("header.premium")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={ROUTES.settings}>
            <Settings
              aria-hidden
              className="size-4"
            />
            {t("header.settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => signOut.mutate()}
          disabled={signOut.isPending}
        >
          <LogOut className="size-4" />
          {t("header.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
