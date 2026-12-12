import BikeFrame from "@/assets/loaders/bike-frame.svg?react"
import Wheel from "@/assets/loaders/wheel.svg?react"

export function BikeIllustration() {
  // Wheel positions are the Figma geometry inside the 60 × 60 frame.
  return (
    <div className="absolute top-2 left-1/2 size-15 -translate-x-1/2 text-foreground">
      <BikeFrame className="absolute inset-0 size-full" />
      {[3.75, 33.75].map((left) => (
        <Wheel
          key={left}
          className="absolute motion-safe:animate-loader-spin"
          style={{ left, top: 28.75, width: 22.5, height: 22.5 }}
        />
      ))}
    </div>
  )
}
