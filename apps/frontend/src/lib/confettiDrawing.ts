import type { ConfettiPiece } from "@/lib/confetti"

export type ConfettiColors = {
  /** Pairs: the front of the paper and its back in the shade. */
  papers: readonly (readonly [front: string, back: string])[]
  /** What a paper flashes with as it faces the light. */
  glint: string
}

const FALLBACK = ["currentcolor", "currentcolor"] as const

const colorsOf = (piece: ConfettiPiece, { papers }: ConfettiColors) =>
  papers[piece.color % papers.length] ?? FALLBACK

function drawPaper(
  context: CanvasRenderingContext2D,
  piece: ConfettiPiece,
  colors: ConfettiColors,
) {
  const side = Math.cos(piece.flip)
  const [front, back] = colorsOf(piece, colors)
  const halfWidth = piece.width / 2
  const halfHeight = (piece.height / 2) * side
  // Paper is never quite flat: seen from its edge, it is an arc and not a line.
  const bend = Math.sin(piece.flip) * piece.height * 0.22

  context.save()
  context.translate(piece.x, piece.y)
  context.rotate(piece.turn)
  context.beginPath()
  context.moveTo(-halfWidth, -halfHeight)
  context.quadraticCurveTo(0, -halfHeight + bend, halfWidth, -halfHeight)
  context.lineTo(halfWidth, halfHeight)
  context.quadraticCurveTo(0, halfHeight + bend, -halfWidth, halfHeight)
  context.closePath()
  context.fillStyle = side > 0 ? front : back
  context.fill()
  // The moment it faces the light it glints.
  if (side > 0.86) {
    context.globalAlpha = (side - 0.86) * 4.5
    context.fillStyle = colors.glint
    context.fill()
  }
  context.restore()
}

function drawStreamer(
  context: CanvasRenderingContext2D,
  piece: ConfettiPiece,
  colors: ConfettiColors,
) {
  const [front, back] = colorsOf(piece, colors)
  const points = [piece, ...piece.tail]
  // The ribbon is a spiral seen from the side: its edge swings to and fro.
  const edgeAt = (index: number) => {
    const point = points[index] ?? piece
    const before = points[index - 1] ?? point
    const after = points[index + 1] ?? point
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
    const swing = Math.sin(piece.flip * 0.5 + index * 0.62) * 5
    return {
      x: point.x - ((after.y - before.y) / length) * swing,
      y: point.y + ((after.x - before.x) / length) * swing,
    }
  }
  for (let index = 0; index < points.length - 1; index++) {
    const from = edgeAt(index)
    const to = edgeAt(index + 1)
    context.beginPath()
    context.moveTo(from.x, from.y - piece.width / 2)
    context.lineTo(to.x, to.y - piece.width / 2)
    context.lineTo(to.x, to.y + piece.width / 2)
    context.lineTo(from.x, from.y + piece.width / 2)
    context.closePath()
    context.fillStyle = Math.cos(piece.flip * 0.5 + index * 0.62) > 0 ? front : back
    context.fill()
  }
}

export function drawConfetti(
  context: CanvasRenderingContext2D,
  pieces: readonly ConfettiPiece[],
  colors: ConfettiColors,
) {
  for (const piece of pieces) {
    if (piece.wait > 0) continue
    if (piece.tail.length > 0) drawStreamer(context, piece, colors)
    else drawPaper(context, piece, colors)
  }
}
