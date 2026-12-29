import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import {
  JoinRequestAction,
  type JoinRequestActionProps,
} from "@/features/participation-request/components/JoinRequestAction"

type EventJoinActionProps = {
  /** What asking does on this event (`joinLabelKey`). */
  readonly label: string
  readonly isSignedIn: boolean
  /** A visitor is not told to sign up before the session is known. */
  readonly isSessionPending: boolean
  readonly request: JoinRequestActionProps["state"]
  readonly isRequestLoading: boolean
  /** Where a visitor comes back to after signing in. */
  readonly from: string
  readonly onRequest: () => void
}

/**
 * The way to a seat: a request for someone signed in, the sign-up for a visitor.
 * Its text takes the colour of the surface around it, which may be dark.
 */
export function EventJoinAction({
  label,
  isSignedIn,
  isSessionPending,
  request,
  isRequestLoading,
  from,
  onRequest,
}: EventJoinActionProps) {
  const { t } = useTranslation()

  if (isSignedIn) {
    return (
      <JoinRequestAction
        label={label}
        state={request}
        isLoading={isRequestLoading}
        onRequest={onRequest}
      />
    )
  }
  if (isSessionPending) return <Button disabled>{label}</Button>
  return (
    <>
      <Button asChild>
        <Link
          to={ROUTES.signup}
          search={{ from }}
        >
          {label}
        </Link>
      </Button>
      <p className="text-center typo-small">
        {t("events.detail.hasAccount")}{" "}
        <Link
          to={ROUTES.login}
          search={{ from }}
          className="font-medium underline underline-offset-4"
        >
          {t("events.detail.signIn")}
        </Link>
      </p>
    </>
  )
}
