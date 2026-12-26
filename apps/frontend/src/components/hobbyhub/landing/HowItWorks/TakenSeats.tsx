/** The three people of the first two steps' pictures. */
export function TakenSeats() {
  return Array.from({ length: 3 }, (_, index) => (
    <span
      key={index}
      className="size-6 rounded-full bg-primary"
    />
  ))
}
