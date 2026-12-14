import { ActivityAvatar, type AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"

/** A crew: small activity avatars side by side, each reaching a little over the last. */
export function ActivityAvatarGroup({ avatars }: { avatars: readonly AvatarKind[] }) {
  return (
    <span className="flex -space-x-1.5">
      {avatars.map((kind) => (
        <ActivityAvatar
          key={kind}
          avatar={kind}
          size="sm"
        />
      ))}
    </span>
  )
}
