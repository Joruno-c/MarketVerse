import type { FerryStudiesPlan } from './ferrySites'
import type { SiteParts } from './siteParts'
export function ferryShape(plan: FerryStudiesPlan, model: SiteParts) {
  const { part, simple, s, metal, taper, ivory, stone, amber, clear, glass, lattice, signs, at } =
    model
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case '601880.SH': {
      part(0, 0.213, 0.245, 0.347, { ...at(-0.168, 0.037), ...stone })
      part(0, 0.279, 0.202, 0.348, { ...at(0.176, -0.034), ...metal })
      for (const n of signs)
        part(0.164, 0.88 + 0.12 * n, 0.079, 0.119, {
          ...at(0.185 * n, -0.014),
          ...{ ...metal, skin: s.truss },
        })
      part(0.636, 0.731, 0.479, 0.158, { ...at(-0.01, -0.012), ...amber })
      if (!simple) part(0.487, 0.679, 0.039, 0.051, { ...at(0.007, -0.013), ...stone })
      if (!simple) part(0.343, 0.524, 0.195, 0.123, { ...at(0.023, -0.012), ...red })
      if (!simple) part(0, 0.081, 0.449, 0.395, { ...at(0.001, 0.033), ...pool })
      if (!simple) part(0.202, 0.305, 0.159, 0.154, { ...at(-0.172, 0.113), ...blue })
      if (!simple) part(0.21, 0.417, 0.133, 0.126, { ...at(0.181, -0.116), ...ivory })
      if (!simple) part(0.711, 0.783, 0.145, 0.136, { ...at(-0.186, -0.021), ...amber })
      return
    }

    case '002831.SZ': {
      part(0, 0.614, 0.342, 0.256, { ...at(-0.012, 0.015), ...{ ...blue, skin: s.cooler } })
      part(0, 0.83, 0.138, 0.337, { ...at(-0.167, 0.022), ...ivory, yaw: -0.178 })
      part(0, 1, 0.369, 0.088, { ...at(0.008, -0.134), ...ivory, yaw: 0.156 })
      part(0, 0.663, 0.109, 0.272, { ...at(0.171, 0.044), ...ivory, yaw: 0.284 })
      part(0.604, 0.702, 0.313, 0.227, { ...at(0.084, 0.066), ...amber, yaw: -0.122 })
      if (!simple) part(0.121, 0.455, 0.231, 0.107, { ...at(-0.049, 0.121), ...clear })
      if (!simple) part(0.417, 0.475, 0.248, 0.039, { ...at(-0.018, 0.161), ...metal })
      if (!simple) part(0.779, 0.851, 0.166, 0.164, { ...at(-0.104, -0.076), ...sand })
      if (!simple) part(0, 0.101, 0.246, 0.149, { ...at(0.066, 0.153), ...ivory })
      return
    }

    case '600398.SH': {
      part(0, 0.925, 0.246, 0.28, { ...at(-0.154, -0.022), ...lattice, yaw: -0.113 })
      part(0, 1, 0.233, 0.322, { ...at(0.128, -0.016), ...stone, yaw: 0.146 })
      part(0, 0.843, 0.262, 0.156, { ...at(0, 0.061), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.673, 0.904, 0.136, 0.148, { ...at(0.113 * n, 0.097), ...ivory, yaw: -0.201 * n })
      if (!simple)
        for (const n of signs)
          part(0.542, 0.72, 0.109, 0.131, { ...at(0.072 * n, 0.126), ...ivory, yaw: -0.174 * n })
      if (!simple)
        for (const n of signs)
          part(0.454, 0.598, 0.077, 0.118, { ...at(0.031 * n, 0.148), ...ivory, yaw: -0.133 * n })
      if (!simple) part(0.096, 0.524, 0.045, 0.092, { ...at(0.005, 0.124), ...metal })
      if (!simple) part(0.153, 0.261, 0.135, 0.107, { ...at(-0.107, 0.11), ...glass })
      if (!simple) part(0.237, 0.402, 0.157, 0.114, { ...at(0.121, 0.121), ...glass })
      return
    }

    case '603486.SH': {
      part(0, 0.786, 0.365, 0.238, { ...at(0.014, -0.097), ...ivory })
      part(0.712, 1, 0.174, 0.181, { ...at(-0.079, -0.123), ...clear })
      part(0.704, 0.959, 0.169, 0.19, { ...at(0.108, -0.123), ...glass })
      part(0, 0.252, 0.324, 0.251, { ...at(0.004, 0.106), ...ivory, round: true })
      part(0.193, 0.316, 0.139, 0.12, { ...at(0.02, 0.036), ...metal, round: true })
      if (!simple) part(0.075, 0.305, 0.271, 0.093, { ...at(0.014, 0.021), ...stone })
      if (!simple)
        part(0.122, 0.18, 0.348, 0.261, { ...at(0.013, 0.119), ...blue, round: true, ring: true })
      if (!simple) part(0.366, 0.679, 0.101, 0.097, { ...at(-0.141, -0.009), ...metal })
      if (!simple) part(0.595, 0.712, 0.256, 0.118, { ...at(0.036, -0.014), ...pool })
      if (!simple) part(0.302, 0.357, 0.083, 0.086, { ...at(0.008, 0.034), ...red, round: true })
      return
    }

    case '002444.SZ': {
      part(0, 0.926, 0.386, 0.238, { ...at(0.014, -0.077), ...{ ...stone, skin: s.rack } })
      part(0, 0.697, 0.112, 0.129, { ...at(-0.027, 0.072), ...amber })
      for (const n of signs)
        part(0.644, 0.88, 0.098, 0.142, {
          ...at(-0.025 + 0.093 * n, 0.067),
          ...amber,
          yaw: -0.193 * n,
        })
      part(0.747, 1, 0.14, 0.155, { ...at(-0.023, -0.022), ...metal, round: true, ring: true })
      if (!simple) part(0.583, 0.708, 0.248, 0.153, { ...at(-0.019, 0.083), ...amber })
      if (!simple) part(0.13, 0.562, 0.041, 0.145, { ...at(-0.024, 0.084), ...metal })
      if (!simple) part(0, 0.512, 0.123, 0.182, { ...at(0.177, 0.049), ...glass })
      if (!simple) part(0, 0.239, 0.163, 0.166, { ...at(-0.181, 0.092), ...red })
      if (!simple) part(0.475, 0.572, 0.201, 0.128, { ...at(0.144, 0.012), ...ivory })
      return
    }

    case '300122.SZ': {
      part(0, 1, 0.291, 0.227, { ...at(-0.096, -0.085), ...ivory })
      part(0, 0.484, 0.198, 0.199, { ...at(0.159, -0.087), ...metal })
      part(0.216, 0.378, 0.479, 0.145, { ...at(0.017, 0.071), ...clear })
      for (const k of [-1, 0, 1])
        part(0, 0.617 - 0.125 * k, 0.124, 0.123, { ...at(0.151 * k, 0.081), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.599 - 0.125 * k, 0.708 - 0.125 * k, 0.107, 0.105, {
            ...at(0.151 * k, 0.081),
            ...blue,
            round: true,
          })
      if (!simple) part(0.743, 0.829, 0.298, 0.241, { ...at(-0.086, -0.076), ...glass })
      if (!simple) part(0, 0.127, 0.342, 0.284, { ...at(0.069, 0.024), ...stone })
      if (!simple) part(0.356, 0.429, 0.146, 0.196, { ...at(0.105, -0.036), ...pool })
      return
    }

    case '603338.SH': {
      part(0, 0.481, 0.287, 0.288, { ...at(-0.114, -0.06), ...{ ...stone, skin: s.rack } })
      part(0, 0.185, 0.306, 0.264, { ...at(0.109, 0.043), ...sand })
      part(0.148, 0.637, 0.137, 0.162, { ...at(0.139, 0.024), ...{ ...metal, skin: s.truss } })
      part(0.56, 0.911, 0.088, 0.121, { ...at(0.137, 0.024), ...metal })
      part(0.848, 1, 0.271, 0.207, { ...at(0.098, 0.033), ...red, round: true, ring: true })
      if (!simple) part(0.839, 0.898, 0.275, 0.216, { ...at(0.097, 0.034), ...stone })
      if (!simple) part(0.348, 0.561, 0.217, 0.079, { ...at(0.044, -0.012), ...red })
      if (!simple) part(0, 0.192, 0.212, 0.137, { ...at(-0.167, 0.124), ...metal })
      if (!simple) part(0.286, 0.398, 0.246, 0.159, { ...at(-0.119, 0.02), ...glass })
      if (!simple)
        part(0.123, 0.202, 0.246, 0.179, { ...at(0.13, 0.031), ...blue, round: true, ring: true })
      return
    }

    case '601136.SH': {
      part(0, 1, 0.367, 0.258, { ...at(-0.03, -0.047), ...lattice })
      part(0, 0.712, 0.154, 0.262, { ...at(0.173, -0.034), ...stone, yaw: -0.096 })
      part(0.243, 0.792, 0.347, 0.141, { ...at(0.038, 0.104), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.364 + 0.151 * k, 0.411 + 0.151 * k, 0.382, 0.088, {
            ...at(0.018 + 0.025 * k, 0.166),
            ...amber,
          })
      if (!simple) part(0.589, 0.737, 0.145, 0.122, { ...at(-0.078, 0.144), ...blue })
      if (!simple) part(0.477, 0.663, 0.118, 0.164, { ...at(0.109, 0.123), ...pool })
      if (!simple) part(0, 0.183, 0.466, 0.268, { ...at(-0.028, 0.05), ...clear })
      if (!simple) part(0.746, 0.854, 0.241, 0.139, { ...at(0.077, 0.078), ...metal })
      if (!simple) part(0.718, 0.921, 0.12, 0.112, { ...at(-0.153, 0.031), ...ivory })
      return
    }

    case '600105.SH': {
      part(0, 1, 0.24, 0.258, { ...at(-0.118, -0.07), ...{ ...stone, skin: s.rack } })
      part(0, 0.847, 0.208, 0.252, { ...at(0.118, -0.069), ...blue })
      part(0, 0.293, 0.272, 0.236, { ...at(0.015, 0.09), ...stone, round: true, ring: true })
      if (!simple) part(0.176, 0.867, 0.079, 0.127, { ...at(0.007, 0.062), ...pool })
      if (!simple) part(0.217, 0.782, 0.048, 0.125, { ...at(-0.099, 0.054), ...red })
      if (!simple) part(0.228, 0.619, 0.057, 0.118, { ...at(0.118, 0.07), ...amber })
      if (!simple) part(0.79, 0.903, 0.116, 0.158, { ...at(0.013, 0.077), ...metal })
      if (!simple) part(0.713, 0.821, 0.101, 0.14, { ...at(-0.111, 0.063), ...ivory })
      if (!simple) part(0.584, 0.698, 0.118, 0.151, { ...at(0.131, 0.036), ...clear })
      if (!simple)
        part(0.217, 0.316, 0.295, 0.257, { ...at(0.016, 0.082), ...metal, round: true, ring: true })
      return
    }

    case '300748.SZ': {
      part(0, 0.852, 0.218, 0.256, { ...at(-0.162, -0.057), ...metal })
      part(0.8, 1, 0.229, 0.277, { ...at(-0.163, -0.056), ...red })
      part(0, 0.675, 0.194, 0.277, { ...at(0.163, 0.032), ...{ ...stone, skin: s.rack } })
      part(0.624, 0.81, 0.215, 0.291, { ...at(0.162, 0.035), ...blue })
      part(0, 0.427, 0.299, 0.168, { ...at(0.004, -0.04), ...stone, profile: taper(0.632) })
      if (!simple) part(0, 0.11, 0.412, 0.212, { ...at(0.008, 0.046), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.103, 0.239, 0.041, 0.111, {
            ...at(-0.039 + 0.066 * k, 0.128),
            ...amber,
            yaw: 0.094,
          })
      if (!simple) part(0.348, 0.45, 0.235, 0.102, { ...at(-0.016, -0.085), ...lattice })
      if (!simple) part(0.27, 0.33, 0.125, 0.144, { ...at(0.113, 0.11), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
