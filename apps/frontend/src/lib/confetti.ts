type Point = { x: number; y: number }

/** One paper cut that tumbles down, or the head of a streamer. */
export type ConfettiPiece = Point & {
  /** Seconds until it leaves the barrel. */
  wait: number
  vx: number
  vy: number
  width: number
  height: number
  /** How fast the air stops it, per second. */
  drag: number
  /** The speed it settles at once it only floats down, px/s. */
  fall: number
  /** Turned in the plane of the screen, and over its own axis. */
  turn: number
  turnSpeed: number
  flip: number
  flipSpeed: number
  sway: number
  swaySpeed: number
  swaySize: number
  color: number
  /** The points a streamer trails behind its head; none for a paper cut. */
  tail: Point[]
}

export type ConfettiShot = {
  /** Where it goes off, as a share of the width and the height. */
  x: number
  y: number
  /** The middle of the fan in degrees, 90 is straight up, and its width. */
  aim: number
  fan: number
  /** How high it reaches, as a share of the height. */
  reach: number
  pieces: number
  streamers?: number
  /** Seconds after the start. */
  after?: number
}

type Size = { width: number; height: number }

const TAIL_POINTS = 22
const TAIL_STEP = 5
/** Above this speed the air holds a piece on its line; below it, it sways. */
const CALM_SPEED = 420

const between = (random: () => number, from: number, to: number) => from + random() * (to - from)

function createPiece(
  shot: ConfettiShot,
  size: Size,
  isStreamer: boolean,
  random: () => number,
): ConfettiPiece {
  // Near pieces are bigger and faster than far ones, which gives the cloud depth.
  const depth = between(random, 0.7, 1.25)
  // Two throws of the dice: most pieces go up the middle, fewer to the sides.
  const angle = ((shot.aim + (random() + random() - 1) * shot.fan) * Math.PI) / 180
  const drag = between(random, 2.7, 3.7)
  const speed = size.height * shot.reach * drag * between(random, 0.45, 1.25)
  const start = { x: size.width * shot.x, y: size.height * shot.y }

  return {
    ...start,
    wait: (shot.after ?? 0) + random() * 0.07,
    vx: Math.cos(angle) * speed,
    vy: -Math.sin(angle) * speed,
    width: (isStreamer ? 6 : between(random, 6, 9)) * depth,
    height: between(random, 9, 14) * depth,
    drag,
    fall: between(random, 110, 175) * depth,
    turn: random() * Math.PI * 2,
    turnSpeed: between(random, -2.4, 2.4),
    flip: random() * Math.PI * 2,
    flipSpeed: between(random, 5, 10) * (random() < 0.5 ? -1 : 1),
    sway: random() * Math.PI * 2,
    swaySpeed: between(random, 2.2, 4.2),
    swaySize: between(random, 25, 75),
    color: Math.floor(random() * 3),
    tail: isStreamer ? Array.from({ length: TAIL_POINTS }, () => ({ ...start })) : [],
  }
}

export function createConfetti(
  shots: readonly ConfettiShot[],
  size: Size,
  random: () => number = Math.random,
) {
  return shots.flatMap((shot) => [
    ...Array.from({ length: shot.pieces }, () => createPiece(shot, size, false, random)),
    ...Array.from({ length: shot.streamers ?? 0 }, () => createPiece(shot, size, true, random)),
  ])
}

/** Moves a piece by `seconds`: the shot dies away in the air and it floats down. */
export function moveConfetti(piece: ConfettiPiece, seconds: number) {
  if (piece.wait > 0) {
    piece.wait -= seconds
    return
  }
  const speed = Math.hypot(piece.vx, piece.vy)
  const calm = Math.max(0, 1 - speed / CALM_SPEED)
  const slowed = 1 - Math.exp(-piece.drag * seconds)
  // Lying flat it rests on the air, on its edge it cuts through.
  const fall = piece.fall * (1.4 - 0.7 * Math.abs(Math.cos(piece.flip)))

  piece.vx -= piece.vx * slowed
  piece.vy += (fall - piece.vy) * slowed
  piece.sway += piece.swaySpeed * seconds
  piece.x += (piece.vx + Math.cos(piece.sway) * piece.swaySize * calm) * seconds
  piece.y += piece.vy * seconds
  piece.flip += piece.flipSpeed * (0.6 + speed / 500) * seconds
  piece.turn += (piece.turnSpeed + Math.sin(piece.sway) * calm * 1.5) * seconds

  let ahead: Point = piece
  for (const point of piece.tail) {
    const dx = point.x - ahead.x
    const dy = point.y - ahead.y
    const distance = Math.hypot(dx, dy)
    if (distance > TAIL_STEP) {
      point.x = ahead.x + (dx / distance) * TAIL_STEP
      point.y = ahead.y + (dy / distance) * TAIL_STEP
    }
    ahead = point
  }
}

export const isConfettiGone = (piece: ConfettiPiece, height: number) =>
  piece.wait <= 0 &&
  piece.vy > 0 &&
  Math.min(piece.y, piece.tail.at(-1)?.y ?? piece.y) > height + 20
