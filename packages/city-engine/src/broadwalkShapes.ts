import type { BroadwalkStudiesPlan } from './broadwalkSites'
import type { SiteParts } from './siteParts'
export function broadwalkShape(plan: BroadwalkStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    metal,
    taper,
    flare,
    ivory,
    stone,
    amber,
    planted,
    clear,
    glass,
    lattice,
    signs,
    at,
  } = model
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case '0977.HK': {
      part(0, 1, 0.122, 0.236, { ...at(-0.163, -0.004), ...blue })
      part(0, 0.849, 0.124, 0.246, { ...at(0.168, 0.014), ...blue })
      part(0.736, 0.874, 0.346, 0.154, { ...at(-0.014, -0.002), ...blue })
      part(0, 0.296, 0.486, 0.217, { ...at(0.005, 0.004), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.209, 0.531 - 0.094 * k, 0.087, 0.125, { ...at(0.001 + 0.107 * k, 0.03), ...glass })
      if (!simple)
        part(0.477, 0.674, 0.097, 0.146, { ...at(-0.031, 0.024), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.076, 0.341, 0.085, 0.05, { ...at(-0.217, 0.015 + 0.074 * k), ...amber })
      if (!simple) part(0.167, 0.271, 0.291, 0.124, { ...at(0.006, 0.089), ...clear })
      if (!simple) part(0.502, 0.725, 0.111, 0.067, { ...at(0.108, 0.081), ...metal })
      return
    }

    case '2026.HK': {
      part(0, 1, 0.158, 0.239, { ...at(-0.153, -0.072), ...glass, yaw: -0.069 })
      part(0, 0.842, 0.283, 0.143, { ...at(0.037, -0.115), ...blue, yaw: 0.142 })
      part(0, 0.646, 0.135, 0.239, { ...at(0.179, 0.047), ...lattice, yaw: 0.209 })
      part(0.358, 0.512, 0.422, 0.171, { ...at(0.019, 0.064), ...clear, yaw: -0.101 })
      if (!simple) part(0, 0.061, 0.525, 0.152, { ...at(0.012, 0.119), ...stone })
      if (!simple) part(0.051, 0.137, 0.199, 0.127, { ...at(-0.017, 0.127), ...ivory })
      if (!simple)
        part(0.106, 0.204, 0.119, 0.113, {
          ...at(-0.02, 0.129),
          ...glass,
          profile: taper(0.589, 0.85),
        })
      if (!simple) part(0.18, 0.252, 0.051, 0.062, { ...at(-0.014, 0.119), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.003, 0.084, 0.054, 0.086, { ...at(-0.008 + 0.066 * n, 0.157), ...stone })
      if (!simple) part(0, 0.194, 0.145, 0.142, { ...at(-0.182, 0.083), ...metal })
      if (!simple) part(0.702, 0.874, 0.168, 0.151, { ...at(0.059, 0.01), ...clear })
      return
    }

    case '2261.HK': {
      part(0, 1, 0.182, 0.214, { ...at(0.11, -0.081), ...{ ...stone, skin: s.rack } })
      part(0, 0.709, 0.292, 0.293, { ...at(-0.039, 0.057), ...metal, round: true })
      part(0.191, 0.753, 0.132, 0.281, { ...at(-0.174, 0.02), ...red })
      part(0.64, 0.815, 0.187, 0.191, { ...at(-0.043, 0.084), ...amber, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.388 + 0.146 * k, 0.463 + 0.146 * k, 0.347, 0.331, {
            ...at(-0.023, 0.052),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.553, 0.814, 0.14, 0.146, { ...at(-0.132, 0.117), ...red })
      if (!simple) part(0.115, 0.278, 0.061, 0.195, { ...at(0.146, 0.061), ...ivory })
      if (!simple) part(0.763, 0.937, 0.209, 0.21, { ...at(0.109, -0.049), ...clear })
      if (!simple) part(0.641, 0.921, 0.098, 0.097, { ...at(-0.054, 0.052), ...stone, round: true })
      return
    }

    case '0152.HK': {
      part(0, 0.769, 0.181, 0.278, { ...at(-0.154, -0.056), ...metal })
      part(0, 1, 0.21, 0.212, { ...at(0.144, -0.068), ...lattice })
      part(0.556, 0.673, 0.482, 0.168, { ...at(0.009, 0.003), ...{ ...metal, skin: s.truss } })
      part(0, 0.847, 0.117, 0.147, { ...at(0.158, 0.073), ...blue })
      part(0.748, 0.866, 0.268, 0.206, { ...at(0.089, 0.019), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.321 + 0.171 * k, 0.403 + 0.171 * k, 0.162, 0.136, {
            ...at(-0.144, 0.116),
            ...sand,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.276 + 0.171 * k, 0.333 + 0.171 * k, 0.184, 0.161, {
            ...at(-0.149, 0.097),
            ...amber,
          })
      if (!simple) part(0, 0.296, 0.191, 0.152, { ...at(0.047, 0.122), ...clear })
      if (!simple) part(0.652, 0.796, 0.157, 0.173, { ...at(-0.186, 0.021), ...clear })
      if (!simple) part(0.479, 0.601, 0.21, 0.136, { ...at(0.144, 0.099), ...red })
      return
    }

    case '9898.HK': {
      part(0, 1, 0.221, 0.212, { ...at(-0.103, -0.052), ...metal })
      part(0, 0.443, 0.431, 0.405, { ...at(-0.033, -0.014), ...glass, round: true })
      part(0.377, 0.678, 0.406, 0.329, { ...at(0.006, 0.012), ...lattice, round: true })
      part(0.584, 0.878, 0.361, 0.31, { ...at(0.062, 0.044), ...glass, round: true })
      part(0.735, 0.951, 0.218, 0.203, { ...at(0.115, 0.087), ...amber, round: true })
      if (!simple)
        part(0.309, 0.367, 0.448, 0.418, { ...at(-0.033, -0.014), ...red, round: true, ring: true })
      if (!simple)
        part(0.52, 0.582, 0.434, 0.361, { ...at(0.006, 0.012), ...ivory, round: true, ring: true })
      if (!simple)
        part(0.769, 0.842, 0.379, 0.339, { ...at(0.062, 0.044), ...amber, round: true, ring: true })
      if (!simple) part(0.861, 0.963, 0.166, 0.183, { ...at(0.124, 0.102), ...red, yaw: 0.083 })
      if (!simple) part(0.531, 0.69, 0.123, 0.162, { ...at(-0.152, 0.046), ...metal })
      return
    }

    case '1030.HK': {
      part(0, 0.733, 0.494, 0.215, { ...at(-0.011, -0.094), ...sand, yaw: 0.071 })
      part(0, 1, 0.212, 0.272, { ...at(-0.121, 0.05), ...planted, yaw: -0.076 })
      part(0, 0.462, 0.166, 0.27, { ...at(0.161, 0.054), ...metal, yaw: 0.186 })
      part(0, 0.144, 0.44, 0.327, { ...at(0.005, 0.001), ...glass })
      if (!simple) part(0.317, 0.674, 0.212, 0.104, { ...at(-0.063, 0.031), ...clear, yaw: -0.221 })
      if (!simple) part(0.101, 0.203, 0.147, 0.124, { ...at(0.008, 0.066), ...ivory, round: true })
      if (!simple) part(0.167, 0.425, 0.167, 0.157, { ...at(-0.175, 0.138), ...red, yaw: -0.202 })
      if (!simple) part(0.341, 0.575, 0.199, 0.179, { ...at(0.149, 0.117), ...pool, yaw: 0.284 })
      if (!simple)
        part(0.758, 0.906, 0.238, 0.265, { ...at(-0.119, 0.07), ...lattice, yaw: -0.061 })
      if (!simple)
        part(0.645, 0.813, 0.213, 0.154, { ...at(-0.033, -0.066), ...planted, yaw: 0.067 })
      return
    }

    case '9621.HK': {
      part(0, 1, 0.138, 0.275, { ...at(0.19, -0.011), ...{ ...stone, skin: s.rack } })
      part(0, 0.726, 0.342, 0.181, { ...at(-0.048, -0.109), ...{ ...blue, skin: s.cooler } })
      part(0, 0.456, 0.408, 0.157, { ...at(-0.04, 0.113), ...metal })
      part(0.34, 0.577, 0.449, 0.071, { ...at(-0.027, 0.033), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.468, 0.851 - 0.069 * k, 0.112, 0.162, {
            ...at(-0.07 + 0.119 * k, -0.074),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.164, 0.326, 0.094, 0.109, {
            ...at(-0.063 + 0.122 * k, 0.149),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0.135, 0.216, 0.483, 0.081, { ...at(-0.025, 0.045), ...amber })
      if (!simple) part(0.509, 0.843, 0.147, 0.147, { ...at(0.148, 0.095), ...glass })
      return
    }

    case '2142.HK': {
      part(0, 0.467, 0.36, 0.267, { ...at(-0.063, -0.018), ...ivory })
      part(0.387, 1, 0.113, 0.178, { ...at(0.009, -0.11), ...clear })
      for (const n of signs)
        part(0.341, 0.81, 0.132, 0.151, {
          ...at(0.023 + 0.113 * n, 0.051),
          ...glass,
          yaw: 0.189 * n,
          profile: flare(0.548, 0.661),
        })
      for (const n of signs)
        part(0.743, 0.907, 0.151, 0.186, {
          ...at(0.023 + 0.114 * n, 0.05),
          ...blue,
          yaw: 0.217 * n,
        })
      if (!simple) part(0, 0.129, 0.231, 0.129, { ...at(-0.088, 0.117), ...stone })
      if (!simple) part(0, 0.214, 0.156, 0.173, { ...at(0.159, 0.138), ...metal })
      if (!simple) part(0.202, 0.327, 0.216, 0.124, { ...at(-0.015, 0.087), ...pool })
      if (!simple) part(0.695, 0.839, 0.153, 0.211, { ...at(0.008, -0.097), ...ivory })
      return
    }

    case '9690.HK': {
      part(0, 0.818, 0.438, 0.151, { ...at(-0.016, -0.106), ...{ ...stone, skin: s.rack } })
      part(0.72, 1, 0.189, 0.226, { ...at(-0.132, -0.094), ...blue })
      for (const n of signs) part(0, 0.497, 0.179, 0.16, { ...at(0.131 * n, 0.065), ...stone })
      part(0.438, 0.572, 0.496, 0.178, { ...at(0.005, 0.083), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.542 + 0.141 * k, 0.637 + 0.141 * k, 0.173, 0.191, {
            ...at(0.126, -0.061),
            ...stone,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0, 0.291, 0.049, 0.153, { ...at(-0.126 + 0.058 * n, 0.134), ...red })
      if (!simple) part(0.196, 0.286, 0.174, 0.153, { ...at(-0.119, 0.122), ...metal })
      if (!simple) part(0.719, 0.862, 0.185, 0.181, { ...at(-0.164, -0.029), ...glass })
      if (!simple) part(0, 0.427, 0.042, 0.161, { ...at(0.009, 0.138), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
