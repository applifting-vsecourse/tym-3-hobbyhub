import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"

describe("NameMedal", () => {
  it("follows the name and reads as a word of its own", () => {
    render(
      <p>
        Jana Nováková
        <NameMedal isPremium />
      </p>,
    )

    expect(screen.getByText(/Jana Nováková/)).toHaveTextContent("Jana Nováková HobbyHub Premium")
  })

  it.each([false, undefined])("is not there when premium is %s", (isPremium) => {
    const { container } = render(<NameMedal isPremium={isPremium} />)

    expect(container).toBeEmptyDOMElement()
  })
})
