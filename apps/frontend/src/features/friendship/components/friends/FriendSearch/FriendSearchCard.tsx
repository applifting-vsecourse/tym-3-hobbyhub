import type { FriendSearchItem } from "@/features/friendship/api/friendshipSchemas"
import { FriendRelationBadge } from "@/features/friendship/components/FriendRelationBadge"
import { SendFriendRequestIcon } from "@/features/friendship/components/friends/FriendSearch/SendFriendRequestIcon"
import { PersonCard } from "@/features/friendship/components/PersonCard"
import { RemoveFriend } from "@/features/friendship/components/RemoveFriend"

/**
 * One person found: the card leads to their profile. A friend can be removed
 * right here (#226).
 */
export function FriendSearchCard({ person }: { person: FriendSearchItem }) {
  return (
    <PersonCard
      person={person}
      aside={<FriendRelationBadge relation={person.relation} />}
      action={
        person.relation === "friends" ? (
          <RemoveFriend
            friendId={person.id}
            friendName={person.name}
            variant="icon"
          />
        ) : person.relation === "none" ? (
          <SendFriendRequestIcon person={person} />
        ) : undefined
      }
    />
  )
}
