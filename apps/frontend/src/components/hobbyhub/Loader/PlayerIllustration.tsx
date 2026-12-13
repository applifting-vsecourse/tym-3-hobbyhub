import FreeSeat from "@/assets/loaders/free-seat.svg?react"
import NewPlayer from "@/assets/loaders/new-player.svg?react"
import Player from "@/assets/loaders/player.svg?react"

export function PlayerIllustration() {
  return (
    <div className="absolute top-6 left-1/2 flex -translate-x-1/2 gap-1.5 text-foreground">
      <Player className="h-8 w-7.5" />
      <span className="relative h-8 w-7.5">
        <FreeSeat className="absolute inset-0 size-full" />
        <NewPlayer className="absolute inset-0 size-full opacity-0 motion-safe:animate-loader-found" />
      </span>
    </div>
  )
}
