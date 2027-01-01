import { curveFlag, surfaces, type Piece } from './architecture'
import type { Glass } from './studyCladding'
import type { TowerKey } from './studyFinish'
import { frontsUS100 } from './frontsUS100'
import { frontsCN100 } from './frontsCN100'
import { frontsHK100 } from './frontsHK100'
import { frontsUS200 } from './frontsUS200'
import { frontsCN200 } from './frontsCN200'
import { frontsHK200 } from './frontsHK200'
import { frontsUS300 } from './frontsUS300'
import { frontsCN300 } from './frontsCN300'
import { frontsHK300 } from './frontsHK300'
import { frontsUS400 } from './frontsUS400'
import { frontsCN400 } from './frontsCN400'
import { frontsHK400 } from './frontsHK400'
import { frontsUS500 } from './frontsUS500'
import { frontsCN500 } from './frontsCN500'
import { frontsHK500 } from './frontsHK500'

// Paint schedules describe the site models, not the companies' quotes.
// The focus names an existing structural surface. It separates e.g. a
// machine hall from its glazing, and a bridge from the piers underneath.
type Focus =
  'glass' | 'atrium' | 'solid' | 'enamel' | 'cooler' | 'garden' | 'truss' | 'rack' | 'podium'
export type Elevation =
  | 'ledger'
  | 'shaft'
  | 'arcade'
  | 'pagoda'
  | 'bronze'
  | 'garden'
  | 'frame'
  | 'sail'
  | 'cable'
  | 'atrium'
  | 'stage'
  | 'loom'
  | 'relief'
  | 'brick'
  | 'veranda'
  | 'hotel'
  | 'grid'
  | 'wicket'
  | 'gate'
  | 'docking'
  | 'clean'
  | 'supply'
  | 'circuit'
  | 'fiber'
  | 'switch'
  | 'cell'
  | 'rotor'
  | 'gantry'
  | 'hangar'
  | 'furnace'
  | 'blades'
  | 'mine'
  | 'kiln'
  | 'depot'
  | 'flume'
  | 'wave'
  | 'shade'
  | 'drum'
  | 'dome'
  | 'coil'
  | 'hoop'
  | 'pod'
  | 'tank'
export type Trim =
  | 'canopy'
  | 'fins'
  | 'ledge'
  | 'trellis'
  | 'parcel'
  | 'cove'
  | 'tracery'
  | 'steel'
  | 'rib'
  | 'tiles'
  | 'gantry'
  | 'circuit'
  | 'vent'
  | 'grille'
  | 'terraces'
  | 'rail'
  | 'glow'
  | 'slot'
  | 'ember'
  | 'weave'
  | 'arch'
  | 'louvre'
  | 'keel'
  | 'lattice'
export type Scheme = readonly [
  focus: Focus,
  elevation: Elevation,
  glass: Glass,
  trim: Trim,
  baysPerUnit: 2 | 3 | 4 | 5 | 6 | 7,
  version?: 'original',
]
export type AddressBook = Readonly<Partial<Record<string, Scheme>>>

export const addresses: AddressBook = {
  ...frontsUS100,
  ...frontsCN100,
  ...frontsHK100,
  ...frontsUS200,
  ...frontsCN200,
  ...frontsHK200,
  ...frontsUS300,
  ...frontsCN300,
  ...frontsHK300,
  ...frontsUS400,
  ...frontsCN400,
  ...frontsHK400,
  ...frontsUS500,
  ...frontsCN500,
  ...frontsHK500,
}

export function siteScheme(t: TowerKey) {
  if (t.kind !== 'stock' || !Object.hasOwn(addresses, t.id)) return
  const plan = addresses[t.id]
  if (plan && !!t.siteStudy === (plan[5] !== 'original')) return plan
}

export function focusWall(p: Piece, plan: Scheme) {
  const skin = p.attr[0] - (p.round ? curveFlag : 0)
  return plan[0] === 'glass' ? skin >= 0 : skin === surfaces[plan[0]]
}

// Leave the inherited signs, vines, solar arrays, openings and handrails
// alone. We never replace a clock or a strip of trim with a run of windows.
export function addressedWall(t: TowerKey, p: Piece, skin: number) {
  if (p.mount !== 'body' || p.panel) return
  const [, , , w, h, d] = p.pos
  if (h < 0.2 || Math.max(w, d) < 0.38 || Math.min(w, d) <= 0.1) return
  const plan = siteScheme(t)
  if (!plan) return
  if (focusWall(p, plan)) return plan
  if (
    skin >= 0 ||
    skin === surfaces.solid ||
    skin === surfaces.enamel ||
    skin === surfaces.atrium ||
    skin === surfaces.truss ||
    skin === surfaces.rack ||
    skin === surfaces.cooler
  )
    return plan
}
