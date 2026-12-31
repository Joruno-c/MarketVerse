import { usaShape } from './usaShapes'
import { chinaShape } from './chinaShapes'
import { nextShape } from './nextShapes'
import { landscapeShape } from './landscapeShapes'
import { bridgeShape } from './bridgeShapes'
import { foundryShape } from './foundryShapes'
import { skywalkShape } from './skywalkShapes'
import { pathShape } from './pathShapes'
import { riverShape } from './riverShapes'
import { orchardShape } from './orchardShapes'
import { viaductShape } from './viaductShapes'
import { harbourShape } from './harbourShapes'
import { quayShape } from './quayShapes'
import { crescentShape } from './crescentShapes'
import { isCrescentStudiesPlan } from './crescentSites'
import { tideShape } from './tideShapes'
import { isTideStudiesPlan } from './tideSites'
import { crownShape } from './crownShapes'
import { isCrownStudiesPlan } from './crownSites'
import { spireShape } from './spireShapes'
import { isSpireStudiesPlan } from './spireSites'
import { millShape } from './millShapes'
import { isMillStudiesPlan } from './millSites'
import { porticoShape } from './porticoShapes'
import { isPorticoStudiesPlan } from './porticoSites'
import { relayShape } from './relayShapes'
import { isRelayStudiesPlan } from './relaySites'
import { kilnShape } from './kilnShapes'
import { isKilnStudiesPlan } from './kilnSites'
import { wharfShape } from './wharfShapes'
import { isWharfStudiesPlan } from './wharfSites'
import { forumShape } from './forumShapes'
import { isForumStudiesPlan } from './forumSites'
import { cutShape } from './cutShapes'
import { isCutStudiesPlan } from './cutSites'
import { estuaryShape } from './estuaryShapes'
import { isEstuaryStudiesPlan } from './estuarySites'
import { atriumShape } from './atriumShapes'
import { isAtriumStudiesPlan } from './atriumSites'
import { forgeShape } from './forgeShapes'
import { isForgeStudiesPlan } from './forgeSites'
import { dockyardShape } from './dockyardShapes'
import { isDockyardStudiesPlan } from './dockyardSites'
import { sailShape } from './sailShapes'
import { isSailStudiesPlan } from './sailSites'
import { strandShape } from './strandShapes'
import { isStrandStudiesPlan } from './strandSites'
import { canopyShape } from './canopyShapes'
import { isCanopyStudiesPlan } from './canopySites'
import { galleryShape } from './galleryShapes'
import { isGalleryStudiesPlan } from './gallerySites'
import { flintShape } from './flintShapes'
import { isFlintStudiesPlan } from './flintSites'
import { lagoonShape } from './lagoonShapes'
import { isLagoonStudiesPlan } from './lagoonSites'
import { hearthShape } from './hearthShapes'
import { isHearthStudiesPlan } from './hearthSites'
import { meridianShape } from './meridianShapes'
import { isMeridianStudiesPlan } from './meridianSites'
import { solsticeShape } from './solsticeShapes'
import { isSolsticeStudiesPlan } from './solsticeSites'
import { terraceShape } from './terraceShapes'
import { isTerraceStudiesPlan } from './terraceSites'
import { meadowShape } from './meadowShapes'
import { isMeadowStudiesPlan } from './meadowSites'
import { breakwaterShape } from './breakwaterShapes'
import { isBreakwaterStudiesPlan } from './breakwaterSites'
import { alleyShape } from './alleyShapes'
import { isAlleyStudiesPlan } from './alleySites'
import { cobaltShape } from './cobaltShapes'
import { isCobaltStudiesPlan } from './cobaltSites'
import { voyageShape } from './voyageShapes'
import { isVoyageStudiesPlan } from './voyageSites'
import { keystoneShape } from './keystoneShapes'
import { isKeystoneStudiesPlan } from './keystoneSites'
import { jadeShape } from './jadeShapes'
import { isJadeStudiesPlan } from './jadeSites'
import { quaysShape } from './quaysShapes'
import { isQuaysStudiesPlan } from './quaysSites'
import { crestShape } from './crestShapes'
import { isCrestStudiesPlan } from './crestSites'
import { rushShape } from './rushShapes'
import { isRushStudiesPlan } from './rushSites'
import { glenShape } from './glenShapes'
import { isGlenStudiesPlan } from './glenSites'
import { willowShape } from './willowShapes'
import { isWillowStudiesPlan } from './willowSites'
import { vectorShape } from './vectorShapes'
import { isVectorStudiesPlan } from './vectorSites'
import { springsShape } from './springsShapes'
import { isSpringsStudiesPlan } from './springsSites'
import { lindenShape } from './lindenShapes'
import { isLindenStudiesPlan } from './lindenSites'
import { kilnsideShape } from './kilnsideShapes'
import { isKilnsideStudiesPlan } from './kilnsideSites'
import { orchidShape } from './orchidShapes'
import { isOrchidStudiesPlan } from './orchidSites'
import { aspenShape } from './aspenShapes'
import { isAspenStudiesPlan } from './aspenSites'
import { willowbankShape } from './willowbankShapes'
import { isWillowbankStudiesPlan } from './willowbankSites'
import { prairieShape } from './prairieShapes'
import { isPrairieStudiesPlan } from './prairieSites'
import { spillwayShape } from './spillwayShapes'
import { isSpillwayStudiesPlan } from './spillwaySites'
import { glasslineShape } from './glasslineShapes'
import { isGlasslineStudiesPlan } from './glasslineSites'
import { filamentShape } from './filamentShapes'
import { isFilamentStudiesPlan } from './filamentSites'
import { ferryShape } from './ferryShapes'
import { isFerryStudiesPlan } from './ferrySites'
import { circuitparkShape } from './circuitparkShapes'
import { isCircuitparkStudiesPlan } from './circuitparkSites'
import { clocktowerShape } from './clocktowerShapes'
import { isClocktowerStudiesPlan } from './clocktowerSites'
import { quaybridgeShape } from './quaybridgeShapes'
import { isQuaybridgeStudiesPlan } from './quaybridgeSites'
import { broadwalkShape } from './broadwalkShapes'
import { isBroadwalkStudiesPlan } from './broadwalkSites'
import { campusShape } from './campusShapes'
import {
  isAsiaAlternatePlan,
  isLandscapeStudiesPlan,
  isBridgeStudiesPlan,
  isFoundryStudiesPlan,
  isSkywalkStudiesPlan,
  isPathStudiesPlan,
  isRiverStudiesPlan,
  isOrchardStudiesPlan,
  isViaductStudiesPlan,
  isHarbourStudiesPlan,
  isQuayStudiesPlan,
  isCampusStudiesPlan,
  isUsaStudiesPlan,
  isChinaStudiesPlan,
  isNextStudiesPlan,
  type SecondSitePlan,
} from './secondSites'
import { asiaAlternateShape } from './asiaAlternateShapes'
import type { SiteParts } from './siteParts'

// A second silhouette is selected only by the local gallery. The price and
// parcel dimensions are still supplied by the same shape builder.
export function secondShape(plan: SecondSitePlan, model: SiteParts) {
  if (isUsaStudiesPlan(plan)) return usaShape(plan, model)
  if (isChinaStudiesPlan(plan)) return chinaShape(plan, model)
  if (isNextStudiesPlan(plan)) return nextShape(plan, model)
  if (isLandscapeStudiesPlan(plan)) return landscapeShape(plan, model)
  if (isBridgeStudiesPlan(plan)) return bridgeShape(plan, model)
  if (isFoundryStudiesPlan(plan)) return foundryShape(plan, model)
  if (isSkywalkStudiesPlan(plan)) return skywalkShape(plan, model)
  if (isPathStudiesPlan(plan)) return pathShape(plan, model)
  if (isRiverStudiesPlan(plan)) return riverShape(plan, model)
  if (isOrchardStudiesPlan(plan)) return orchardShape(plan, model)
  if (isViaductStudiesPlan(plan)) return viaductShape(plan, model)
  if (isHarbourStudiesPlan(plan)) return harbourShape(plan, model)
  if (isQuayStudiesPlan(plan)) return quayShape(plan, model)
  if (isCrescentStudiesPlan(plan)) return crescentShape(plan, model)
  if (isTideStudiesPlan(plan)) return tideShape(plan, model)
  if (isCrownStudiesPlan(plan)) return crownShape(plan, model)
  if (isSpireStudiesPlan(plan)) return spireShape(plan, model)
  if (isMillStudiesPlan(plan)) return millShape(plan, model)
  if (isPorticoStudiesPlan(plan)) return porticoShape(plan, model)
  if (isRelayStudiesPlan(plan)) return relayShape(plan, model)
  if (isKilnStudiesPlan(plan)) return kilnShape(plan, model)
  if (isWharfStudiesPlan(plan)) return wharfShape(plan, model)
  if (isForumStudiesPlan(plan)) return forumShape(plan, model)
  if (isCutStudiesPlan(plan)) return cutShape(plan, model)
  if (isEstuaryStudiesPlan(plan)) return estuaryShape(plan, model)
  if (isAtriumStudiesPlan(plan)) return atriumShape(plan, model)
  if (isForgeStudiesPlan(plan)) return forgeShape(plan, model)
  if (isDockyardStudiesPlan(plan)) return dockyardShape(plan, model)
  if (isSailStudiesPlan(plan)) return sailShape(plan, model)
  if (isStrandStudiesPlan(plan)) return strandShape(plan, model)
  if (isCanopyStudiesPlan(plan)) return canopyShape(plan, model)
  if (isGalleryStudiesPlan(plan)) return galleryShape(plan, model)
  if (isFlintStudiesPlan(plan)) return flintShape(plan, model)
  if (isLagoonStudiesPlan(plan)) return lagoonShape(plan, model)
  if (isHearthStudiesPlan(plan)) return hearthShape(plan, model)
  if (isMeridianStudiesPlan(plan)) return meridianShape(plan, model)
  if (isSolsticeStudiesPlan(plan)) return solsticeShape(plan, model)
  if (isTerraceStudiesPlan(plan)) return terraceShape(plan, model)
  if (isMeadowStudiesPlan(plan)) return meadowShape(plan, model)
  if (isBreakwaterStudiesPlan(plan)) return breakwaterShape(plan, model)
  if (isAlleyStudiesPlan(plan)) return alleyShape(plan, model)
  if (isCobaltStudiesPlan(plan)) return cobaltShape(plan, model)
  if (isVoyageStudiesPlan(plan)) return voyageShape(plan, model)
  if (isKeystoneStudiesPlan(plan)) return keystoneShape(plan, model)
  if (isJadeStudiesPlan(plan)) return jadeShape(plan, model)
  if (isQuaysStudiesPlan(plan)) return quaysShape(plan, model)
  if (isCrestStudiesPlan(plan)) return crestShape(plan, model)
  if (isRushStudiesPlan(plan)) return rushShape(plan, model)
  if (isGlenStudiesPlan(plan)) return glenShape(plan, model)
  if (isWillowStudiesPlan(plan)) return willowShape(plan, model)
  if (isVectorStudiesPlan(plan)) return vectorShape(plan, model)
  if (isSpringsStudiesPlan(plan)) return springsShape(plan, model)
  if (isLindenStudiesPlan(plan)) return lindenShape(plan, model)
  if (isKilnsideStudiesPlan(plan)) return kilnsideShape(plan, model)
  if (isOrchidStudiesPlan(plan)) return orchidShape(plan, model)
  if (isAspenStudiesPlan(plan)) return aspenShape(plan, model)
  if (isWillowbankStudiesPlan(plan)) return willowbankShape(plan, model)
  if (isPrairieStudiesPlan(plan)) return prairieShape(plan, model)
  if (isSpillwayStudiesPlan(plan)) return spillwayShape(plan, model)
  if (isGlasslineStudiesPlan(plan)) return glasslineShape(plan, model)
  if (isFilamentStudiesPlan(plan)) return filamentShape(plan, model)
  if (isFerryStudiesPlan(plan)) return ferryShape(plan, model)
  if (isCircuitparkStudiesPlan(plan)) return circuitparkShape(plan, model)
  if (isClocktowerStudiesPlan(plan)) return clocktowerShape(plan, model)
  if (isQuaybridgeStudiesPlan(plan)) return quaybridgeShape(plan, model)
  if (isBroadwalkStudiesPlan(plan)) return broadwalkShape(plan, model)
  if (isCampusStudiesPlan(plan)) return campusShape(plan, model)
  if (isAsiaAlternatePlan(plan)) return asiaAlternateShape(plan, model)
  const {
    part,
    simple,
    s,
    rail,
    metal,
    taper,
    flare,
    belt,
    ivory,
    stone,
    planted,
    clear,
    glass,
    lattice,
    signs,
    at,
    light,
  } = model
  const timber = { skin: s.enamel, color: { r: 0.703, g: 0.419, b: 0.213 } }
  const red = { skin: s.enamel, color: { r: 0.812, g: 0.161, b: 0.106 } }
  switch (plan) {
    case 'NVDA': {
      // A pair of faceted roof sections separated by a glazed light well.
      part(0, 0.122, 0.927, 0.829, { skin: s.lobby })
      for (const sign of signs) {
        const off = at(sign * 0.218, sign * 0.056)
        const edge = sign < 0 ? 0.532 : 0.399
        part(0.122, edge, 0.352, 0.632, { ...off, ...lattice, profile: flare(0.817, 0.929) })
        const top = sign < 0 ? 1 : 0.812
        part(edge, top, 0.419, 0.749, { ...off, ...ivory, profile: taper(0.087, 0.465) })
        if (!simple) {
          belt(edge, 0.417, 0.771, { ...off, ...metal })
          for (const z of [-0.115, 0.125]) {
            part(edge, top - 0.021, 0.432, 0.129, {
              ...off,
              ...glass,
              z: sign * 0.056 + z,
              profile: taper(0.126, 0.317),
            })
          }
          part(0.185, edge + 0.027, 0.177, 0.12, {
            ...at(sign * 0.218, sign * 0.056 + 0.311, 2),
            ...clear,
            profile: taper(0.66, 0.912),
          })
        }
      }
      part(0.14, 0.481, 0.103, 0.517, { ...clear, profile: flare(0.776, 1) })
      break
    }
    case 'MSFT': {
      part(0, 0.096, 0.957, 0.941, { ...planted })
      const upper = at(-0.292, -0.04),
        lower = at(0.288, 0.082)
      part(0.096, 1, 0.316, 0.691, { ...upper, ...glass, cap: s.solar })
      part(0.096, 0.674, 0.34, 0.637, { ...lower, skin: 1, cap: s.garden })
      // Move the crossing out of the deep courtyard. Both ends still
      // overlap their respective wings, just above the entrance canopy.
      part(0.41, 0.476, 0.339, 0.145, { ...ivory, z: 0.24 })
      part(0.096, 0.351, 0.327, 0.237, { ...upper, ...clear, z: 0.297 })
      part(0.096, 0.5, 0.319, 0.142, { ...lower, ...lattice, z: -0.304 })
      if (!simple) {
        for (const sign of signs)
          part(0.454, 0.496, 0.261, 0.026, { ...light, z: 0.24 + sign * 0.061 })
        for (const y of [0.667, 0.866]) belt(y, 0.356, 0.721, { ...upper, ...ivory })
        for (const y of [0.291, 0.493]) belt(y, 0.361, 0.653, { ...lower, ...timber })
        part(0.092, 0.129, 0.126, 0.872, { ...stone })
      }
      break
    }
    case 'META': {
      part(0, 0.184, 0.948, 0.923, { skin: s.courtyard })
      const left = at(-0.311, 0.014),
        back = at(0.116, -0.284),
        front = at(0.108, 0.272)
      part(0.184, 0.793, 0.302, 0.839, { ...left, ...glass, cap: s.garden })
      part(0.184, 1, 0.566, 0.268, { ...back, ...lattice, cap: s.solar })
      part(0.184, 0.534, 0.573, 0.243, { ...front, ...clear, cap: s.garden })
      part(0.184, 0.339, 0.472, 0.361, { ...planted, x: 0.099, profile: taper(0.667, 0.623) })
      part(0.184, 0.624, 0.148, 0.556, { ...at(0.36), skin: 2, cap: s.garden })
      if (!simple) {
        for (const y of [0.413, 0.606]) belt(y, 0.332, 0.86, { ...left, ...ivory })
        part(0.743, 0.815, 0.289, 0.681, { ...left, ...planted })
        for (const sign of signs) {
          part(0.805, 0.91, 0.147, 0.117, {
            ...at(-0.314, sign * 0.18),
            ...planted,
            round: true,
            profile: taper(0.599),
          })
          part(0.294, 0.383, 0.12, 0.259, { ...at(sign * 0.126 + 0.098), ...timber })
        }
      }
      break
    }
    case 'TSLA': {
      part(0, 0.169, 0.961, 0.928, { ...ivory })
      for (let i = -1; i <= 1; i++) {
        const lane = at(i * 0.305, i * 0.028)
        const h = i === 0 ? 1 : i < 0 ? 0.772 : 0.628
        part(0.169, h, 0.283, 0.812, { ...lane, skin: 3, cap: s.solar })
        if (!simple) {
          part(0.177, h - 0.033, 0.289, 0.053, { ...lane, ...ivory, z: 0.322 + i * 0.028 })
          belt(h - 0.047, 0.295, 0.84, { ...lane, ...ivory })
        }
      }
      part(0.167, 0.469, 0.167, 0.14, { ...at(-0.062, 0.399, 2), ...red })
      part(0.169, 0.423, 0.398, 0.221, { ...at(0.198, 0.324, 1), ...glass })
      if (!simple) part(0.204, 0.34, 0.114, 0.048, { ...at(-0.062, 0.46, 3), ...clear })
      break
    }
    case 'WMT': {
      part(0, 0.107, 0.959, 0.892, { ...planted })
      for (let i = 0; i < 4; i++) {
        const post = at(i < 2 ? -0.242 : 0.25, i % 2 ? 0.205 : -0.217)
        const top = [1, 0.438, 0.841, 0.603][i]
        part(0.107, top, 0.391, 0.348, { ...post, ...glass, cap: s.garden })
        if (!simple) {
          part(0.123, top - 0.055, 0.047, 0.399, { ...post, ...timber, x: post.x + 0.135 })
          belt(top - 0.069, 0.427, 0.384, { ...post, ...timber })
        }
      }
      part(0.121, 0.314, 0.191, 0.337, { ...clear, z: 0.187, profile: flare(0.71, 1) })
      if (!simple) part(0.291, 0.328, 0.348, 0.411, { ...ivory, z: 0.201 })
      break
    }
    case 'V': {
      part(0, 0.184, 0.891, 0.826, { ...glass, cap: s.garden })
      part(0.184, 0.328, 0.837, 0.674, { ...glass, cap: s.garden, z: -0.061 })
      part(0.328, 0.491, 0.762, 0.55, { ...glass, cap: s.garden, z: -0.104 })
      part(0.491, 0.747, 0.563, 0.533, { ...lattice, z: -0.078, profile: flare(0.891, 0.968) })
      part(0.747, 1, 0.526, 0.533, {
        ...glass,
        cap: s.solar,
        z: -0.069,
        yaw: 0.109,
        profile: taper(0.8, 0.91),
      })
      part(0.149, 0.839, 0.246, 0.362, {
        ...at(-0.257, 0.082),
        ...glass,
        yaw: -0.192,
        cap: s.garden,
      })
      if (!simple) {
        for (const [y, w, z] of [
          [0.149, 0.81, 0.412],
          [0.293, 0.753, 0.274],
          [0.452, 0.673, 0.163],
        ])
          part(y, y + 0.036, w, 0.077, { ...planted, z })
        for (const y of [0.552, 0.682]) belt(y, 0.586, 0.571, { ...ivory, z: -0.078 })
      }
      break
    }
    case 'PG': {
      part(0, 0.211, 0.937, 0.714, { skin: 2, cap: s.solid })
      for (const sign of signs) {
        const offset = at(sign * 0.221, -0.035)
        part(0.211, 0.777, 0.334, 0.378, { ...offset, skin: 1, cap: s.solid })
        part(0.777, 1, 0.378, 0.424, { ...offset, ...metal, profile: taper(0.13, 0.379) })
        if (!simple) {
          for (const e of signs)
            part(0.231, 0.784, 0.037, 0.401, { ...offset, x: offset.x + e * 0.148, ...ivory })
          part(0.621, 0.754, 0.237, 0.043, { ...offset, ...stone, z: 0.157 })
          belt(0.589, 0.355, 0.402, { ...offset, ...ivory })
        }
      }
      part(0.169, 0.39, 0.212, 0.288, { ...at(0, 0.169, 2), ...clear, profile: taper(0.77, 0.775) })
      break
    }
    case 'HD': {
      const orange = { skin: s.enamel, color: { r: 0.98, g: 0.339, b: 0.052 } }
      part(0, 0.131, 0.957, 0.917, { skin: s.lobby })
      for (const sign of signs) {
        const bay = at(0.22 * sign, -0.071)
        part(0.131, 0.559, 0.386, 0.725, { ...bay, skin: 1 })
        part(0.559, 0.773, 0.424, 0.75, { ...bay, ...ivory, profile: taper(0.089, 0.969) })
        belt(0.544, 0.425, 0.753, { ...bay, ...orange })
      }
      part(0.131, 1, 0.113, 0.774, { ...glass, z: -0.07, cap: s.vent })
      if (!simple) {
        part(0.131, 0.488, 0.416, 0.153, { ...at(0.029, 0.347, 2), ...orange })
        part(0.131, 0.349, 0.236, 0.086, { ...at(0.029, 0.407, 3), ...clear })
        part(0.355, 0.389, 0.337, 0.118, { ...at(0.029, 0.411, 3), ...metal })
      }
      break
    }
    case 'BAC': {
      part(0, 0.172, 0.96, 0.848, { ...clear, cap: s.garden })
      part(0.172, 0.577, 0.692, 0.614, { ...lattice, profile: taper(0.891, 0.963) })
      part(0.577, 0.838, 0.627, 0.599, { ...glass, profile: taper(0.441, 0.749) })
      part(0.838, 0.899, 0.269, 0.439, { ...clear, profile: taper(0.38, 0.489) })
      part(0.314, 1, 0.043, 0.051, { ...rail, x: -0.264, z: -0.211 })
      part(0.121, 0.698, 0.291, 0.356, {
        ...at(0.182, 0.138),
        ...glass,
        yaw: 0.291,
        profile: taper(0.4, 0.944),
      })
      if (!simple) {
        for (const y of [0.224, 0.342, 0.462])
          belt(y, 0.743 - (y - 0.17) * 0.166, 0.632, { ...metal })
        for (const sign of signs)
          part(0.198, 0.578, 0.025, 0.057, { ...ivory, x: 0.266 * sign, z: 0.291 })
      }
      break
    }
    case 'BA': {
      part(0, 0.16, 0.959, 0.936, { ...metal })
      part(0.16, 0.71, 0.915, 0.782, { ...ivory, cap: s.vent })
      part(0.71, 1, 0.237, 0.677, { ...glass, profile: taper(0.642, 1) })
      for (const x of [-0.292, 0, 0.292]) {
        part(0.16, 0.631, 0.251, 0.068, { ...at(x, 0.399), skin: s.truss })
        if (!simple) {
          belt(0.561, 0.255, 0.084, { ...at(x, 0.399), ...metal })
          part(0.192, 0.526, 0.179, 0.046, { ...at(x, 0.436, 2), ...glass })
          part(0.642, 0.697, 0.281, 0.115, { ...at(x, 0.395), ...light })
        }
      }
      break
    }
    default:
      plan satisfies never
  }
}
