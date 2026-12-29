import { describe, expect, it } from "vitest"

import {
  createConfetti,
  isConfettiGone,
  moveConfetti,
  type ConfettiPiece,
  type ConfettiShot,
} from "@/lib/confetti"

const SIZE = { width: 1000, height: 800 }
const UP: ConfettiShot = { x: 0.5, y: 0.5, aim: 90, fan: 0, reach: 0.4, pieces: 1 }
// The middle of every range, so a test knows what it throws.
const middle = () => 0.5

const fly = (piece: ConfettiPiece, seconds: number) => {
  for (let time = 0; time < seconds; time += 1 / 120) moveConfetti(piece, 1 / 120)
}

describe("confetti", () => {
  it("throws the pieces and the streamers of every shot from its place", () => {
    const pieces = createConfetti(
      [
        { ...UP, pieces: 3, streamers: 2 },
        { ...UP, x: 0 },
      ],
      SIZE,
    )

    expect(pieces).toHaveLength(6)
    expect(pieces.filter(({ tail }) => tail.length > 0)).toHaveLength(2)
    expect(pieces.map(({ x, y }) => [x, y])).toEqual([
      ...Array.from({ length: 5 }, () => [500, 400]),
      [0, 400],
    ])
  })

  it("flies up, dies away in the air and floats down out of the window", () => {
    const [piece] = createConfetti([UP], SIZE, middle)
    if (!piece) throw new Error("no piece")

    fly(piece, 0.5)
    expect(piece.y).toBeLessThan(400)
    expect(isConfettiGone(piece, SIZE.height)).toBe(false)

    fly(piece, 12)
    expect(piece.y).toBeGreaterThan(SIZE.height)
    expect(isConfettiGone(piece, SIZE.height)).toBe(true)
  })

  it("aims the corners at the middle", () => {
    const [left] = createConfetti([{ ...UP, x: 0, aim: 62 }], SIZE, middle)
    const [right] = createConfetti([{ ...UP, x: 1, aim: 118 }], SIZE, middle)

    expect(left?.vx).toBeGreaterThan(0)
    expect(right?.vx).toBeLessThan(0)
  })

  it("keeps a streamer until its whole tail is gone", () => {
    const [streamer] = createConfetti([{ ...UP, pieces: 0, streamers: 1 }], SIZE, middle)
    if (!streamer) throw new Error("no streamer")
    Object.assign(streamer, { wait: 0, vy: 100, y: SIZE.height + 100 })

    expect(isConfettiGone(streamer, SIZE.height)).toBe(false)
  })
})
