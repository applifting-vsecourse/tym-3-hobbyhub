import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { OverCover } from "@/components/hobbyhub/profile/OverCover"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { ProfileCover } from "@/components/hobbyhub/profile/ProfileCover"
import { PREMIUM_COVER_IDS } from "@/components/hobbyhub/profile/profileCovers"

import { PreviewPanel } from "@/features/premium/components/tour/previews/PreviewPanel"

type CoverPreviewProps = {
  /** The viewer's own nickname and picture: this is how their profile would look. */
  name: string
  image: string | null
}

const [WORN, ...OTHERS] = PREMIUM_COVER_IDS

export function CoverPreview({ name, image }: CoverPreviewProps) {
  return (
    <PreviewPanel className="gap-0 p-0">
      <ProfileCover
        cover={WORN}
        className="h-24 rounded-none md:h-28"
      />
      <div className="flex flex-col gap-4 px-4 pb-4">
        <OverCover
          avatarSize="xl"
          className="relative flex items-end gap-4"
        >
          <PremiumAvatar
            isPremium
            size="lg"
          >
            <PersonAvatar
              name={name}
              photo={image}
              size="xl"
            />
          </PremiumAvatar>
          <p className="min-w-0 typo-h3 break-words">{name}</p>
        </OverCover>
        <div className="grid grid-cols-5 gap-2">
          {OTHERS.map((cover) => (
            <ProfileCover
              key={cover}
              cover={cover}
              className="aspect-8/5 h-auto rounded-sm md:h-auto"
            />
          ))}
        </div>
      </div>
    </PreviewPanel>
  )
}
