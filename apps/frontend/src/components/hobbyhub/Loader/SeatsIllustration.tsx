import { Seat } from "@/components/hobbyhub/seats/Seat"

export function SeatsIllustration() {
  return (
    <div className="absolute top-8 left-1/2 flex -translate-x-1/2 gap-2">
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          key={index}
          className="relative"
        >
          <Seat
            state="missing"
            size="loader"
            className="block"
          />
          <span
            className="absolute inset-0 rounded-full bg-primary opacity-0 motion-safe:animate-loader-seat"
            style={{ animationDelay: `${index * 0.3}s` }}
          />
        </span>
      ))}
    </div>
  )
}
