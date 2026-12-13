import { useState } from "react"

import { StarRatingInput } from "@/components/hobbyhub/rating/StarRatingInput"

import { Example } from "@/features/design-system/components/Example"

export function RatingInputDemo() {
  const [stars, setStars] = useState<number | null>(null)
  return (
    <Example
      label="Zadání hvězdiček"
      className="flex-col items-start gap-2"
    >
      <span
        id="rating-input-demo"
        className="typo-label-lg text-foreground"
      >
        Jak se ti akce líbila?
      </span>
      <StarRatingInput
        value={stars}
        onValueChange={setStars}
        aria-labelledby="rating-input-demo"
      />
      <span className="typo-small text-muted-foreground">
        {stars === null ? "Nic nevybráno" : `Vybráno ${stars} z 5`}
      </span>
    </Example>
  )
}
