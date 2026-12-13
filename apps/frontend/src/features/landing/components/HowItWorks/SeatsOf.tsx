import { Seat } from "@/components/hobbyhub/seats/Seat"

export function SeatsOf({ taken, free }: { taken: number; free: number }) {
  return (
    <span className="flex gap-1">
      {Array.from({ length: taken }, (_, index) => (
        <Seat
          key={`t${index}`}
          state="taken"
        />
      ))}
      {Array.from({ length: free }, (_, index) => (
        <Seat
          key={`f${index}`}
          state="free"
        />
      ))}
    </span>
  )
}
