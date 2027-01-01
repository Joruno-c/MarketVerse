import type { Piece } from './architecture'

// Every address uses a single colour sheet while it is selected, independent
// of the number of window bays. Three adjacent cells per volume fit 24
// volumes into one 1024 × 1152 texture, including both wall axes and the roof.
export const lotLayer = { pieces: 24, columns: 8, rows: 9, cell: 128, pad: 3 } as const
// The low five bits select the cell triple. Other bits preserve market
// colours on glass or locate the free end of a blade, even in a side view.
export const faceMask = { stride: 32, glass: 32, up: 64, down: 96 } as const
export function volumeCode(piece: Piece, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= lotLayer.pieces) return 0
  const effect =
    piece.leanX && piece.profile
      ? piece.profile[2] < piece.profile[0]
        ? faceMask.up
        : faceMask.down
      : piece.paint === 'glass'
        ? faceMask.glass
        : 0
  return index + 1 + effect
}

export function sheetCell(index: number, face: 0 | 1 | 2) {
  if (!Number.isInteger(index) || index < 0 || index >= lotLayer.pieces) return
  const { columns, cell, pad } = lotLayer
  const a = index * 3 + face
  return {
    left: (a % columns) * cell + pad,
    top: Math.floor(a / columns) * cell + pad,
    area: cell - pad * 2,
  }
}
