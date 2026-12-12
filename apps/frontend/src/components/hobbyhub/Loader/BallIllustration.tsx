import { ActivityIcon } from "@/components/hobbyhub/activity/ActivityIcon"

export function BallIllustration() {
  return (
    <>
      <ActivityIcon
        activity="basketbal"
        className="absolute top-2.5 left-1/2 size-9 -translate-x-1/2 motion-safe:animate-loader-bounce"
      />
      <span className="absolute top-15.5 left-1/2 h-1.25 w-6.5 -translate-x-1/2 rounded-full bg-foreground opacity-20 motion-safe:animate-loader-shadow" />
    </>
  )
}
