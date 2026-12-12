import { ActivityIcon } from "@/components/hobbyhub/activity/ActivityIcon"

export function DiceIllustration() {
  return (
    <>
      <ActivityIcon
        activity="deskove-hry"
        className="absolute top-6.75 left-1/2 size-8.5 -translate-x-1/2 motion-safe:animate-loader-roll"
      />
      <span className="absolute top-16.5 left-1/2 h-1.25 w-6 -translate-x-1/2 rounded-full bg-foreground opacity-20 motion-safe:animate-loader-roll-shadow" />
    </>
  )
}
