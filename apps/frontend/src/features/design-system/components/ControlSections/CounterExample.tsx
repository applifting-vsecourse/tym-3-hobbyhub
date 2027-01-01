import { useState } from "react"

import { Counter } from "@/components/hobbyhub/fields/Counter"

/** A count on its own, and counts one under another, which from `md` up are rows. */
export function CounterExample() {
  const [minimum, setMinimum] = useState(8)
  const [maximum, setMaximum] = useState(12)

  return (
    <div className="flex flex-col gap-4">
      <Counter
        label="Minimum"
        value={minimum}
        onValueChange={setMinimum}
        min={2}
        max={30}
      />
      <Counter
        label="Maximum v řádku"
        value={maximum}
        onValueChange={setMaximum}
        min={2}
        max={30}
        isRow
      />
    </div>
  )
}
