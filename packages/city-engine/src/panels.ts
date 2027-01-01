// A panel spans the opposite pair of walls parallel to local X (front)
// or local Z (side). A rotated wing keeps the same two faces. The ends,
// soffit, rim and roof keep their original material.
export const panelStyles = { Frame: 1, Band: 2, Pier: 3, Fin: 4 } as const
export type PanelStyle = keyof typeof panelStyles
export type Panel = `${'front' | 'side'}${PanelStyle}`

// A positive code uses the low bit for the axis. Store it above the
// existing 5-bit finish in the signed instance attribute. This is applied
// only to solid and enamel boxes, never to glazing or curved walls.
export const panelStride = 32
export function panelCode(panel: Panel) {
  const side = panel.startsWith('side')
  return 2 * panelStyles[panel.slice(side ? 4 : 5) as PanelStyle] + Number(side)
}

export function wallStyle(panel: Panel, face: number): PanelStyle | undefined {
  const side = face % 2 === 1
  if (side !== panel.startsWith('side')) return
  return panel.slice(side ? 4 : 5) as PanelStyle
}
