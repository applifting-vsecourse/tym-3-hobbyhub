import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import type { NotificationTarget } from "@/features/notification/lib/notificationText"

// Each target is its own `Link`, so the router checks the params and search
// of every page the notifications can lead to.
export function TargetLink({
  target,
  className,
  onClick,
  children,
}: {
  target: NonNullable<NotificationTarget>
  className: string
  onClick: () => void
  children: ReactNode
}) {
  switch (target.kind) {
    case "eventRequests":
      return (
        <Link
          to="/events/$eventId/participants"
          params={{ eventId: target.eventId }}
          search={{ tab: "requests" }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "eventParticipants":
      return (
        <Link
          to="/events/$eventId/participants"
          params={{ eventId: target.eventId }}
          search={{ tab: "participants" }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "eventRatings":
      return (
        <Link
          to="/events/$eventId/ratings"
          params={{ eventId: target.eventId }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "event":
      return (
        <Link
          to="/events/$eventId"
          params={{ eventId: target.eventId }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "groupRequests":
      return (
        <Link
          to="/groups/$groupId/members"
          params={{ groupId: target.groupId }}
          search={{ tab: "requests" }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "group":
      return (
        <Link
          to="/groups/$groupId"
          params={{ groupId: target.groupId }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "profile":
      return (
        <Link
          to="/profile/$userId"
          params={{ userId: target.userId }}
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "myEvents":
      return (
        <Link
          to="/my-events"
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
    case "premium":
      return (
        <Link
          to="/premium"
          className={className}
          onClick={onClick}
        >
          {children}
        </Link>
      )
  }
}
