import { ProfileCover } from "@/components/hobbyhub/profile/ProfileCover"
import { cn } from "@/lib/utils"

type CoverPreviewProps = {
  value: string | null
  firstActivityIcon: string | undefined
  /** The choice when it is a picture of its own: uploaded, or an older address. */
  ownSrc: string | undefined
  /** What a plain band says when nothing is drawn without a choice. */
  blankLabel: string | undefined
  className?: string
}

/** The current choice, as wide as the profile wears it. */
export function CoverPreview({
  value,
  firstActivityIcon,
  ownSrc,
  blankLabel,
  className,
}: CoverPreviewProps) {
  if (ownSrc) {
    return (
      <img
        src={ownSrc}
        alt=""
        className={cn("h-28 w-full rounded-xl bg-accent object-cover md:h-36", className)}
      />
    )
  }
  if (blankLabel && value === null) {
    return (
      <div
        className={cn(
          "flex h-28 w-full items-center justify-center rounded-xl bg-muted typo-small text-muted-foreground md:h-36",
          className,
        )}
      >
        {blankLabel}
      </div>
    )
  }
  return (
    <ProfileCover
      cover={value}
      firstActivityIcon={firstActivityIcon}
      className={className}
    />
  )
}
