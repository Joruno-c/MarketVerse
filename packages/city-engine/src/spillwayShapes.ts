import type { SpillwayStudiesPlan } from './spillwaySites'
import type { SiteParts } from './siteParts'
export function spillwayShape(plan: SpillwayStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    metal,
    taper,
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
    case 'NBIS': {
      part(0, 0.862, 0.294, 0.376, { ...at(-0.121, -0.038), ...{ ...blue, skin: s.cooler } })
      part(0, 0.523, 0.257, 0.241, { ...at(0.131, -0.094), ...blue })
      part(0, 1, 0.195, 0.199, { ...at(0.164, 0.089), ...{ ...metal, skin: s.truss } })
      part(0.344, 0.478, 0.402, 0.097, { ...at(0.016, 0.093), ...amber })
      if (!simple) part(0.706, 0.891, 0.349, 0.409, { ...at(-0.118, -0.037), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.886, 0.937, 0.08, 0.306, { ...at(-0.123 + 0.091 * k, -0.04), ...blue })
      if (!simple) part(0.09, 0.472, 0.082, 0.089, { ...at(-0.131, 0.143), ...amber, round: true })
      if (!simple) part(0.337, 0.873, 0.056, 0.094, { ...at(0.169, 0.163), ...amber, round: true })
      if (!simple) part(0.815, 0.886, 0.234, 0.236, { ...at(0.162, 0.085), ...amber })
      if (!simple) part(0.054, 0.148, 0.383, 0.073, { ...at(0.02, 0.165), ...amber })
      return
    }

    case 'EC': {
      part(0, 0.957, 0.204, 0.209, { ...at(0.096, 0.03), ...metal, round: true })
      part(0.903, 1, 0.123, 0.139, { ...at(0.096, 0.03), ...amber, round: true })
      part(0, 0.407, 0.239, 0.244, { ...at(-0.152, 0.091), ...ivory, round: true })
      part(0, 0.666, 0.171, 0.175, { ...at(-0.074, -0.134), ...{ ...metal, skin: s.truss } })
      part(0, 0.717, 0.171, 0.105, { ...at(0.16, -0.106), ...stone, round: true })
      if (!simple)
        part(0.739, 0.794, 0.234, 0.252, { ...at(0.096, 0.03), ...red, round: true, ring: true })
      if (!simple)
        part(0.476, 0.535, 0.23, 0.244, { ...at(0.096, 0.03), ...red, round: true, ring: true })
      if (!simple)
        part(0.244, 0.332, 0.363, 0.071, { ...at(-0.03, 0.085), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.395, 0.455, 0.21, 0.19, {
          ...at(-0.154, 0.086),
          ...metal,
          round: true,
          profile: taper(0.294),
        })
      if (!simple) part(0.313, 0.673, 0.092, 0.066, { ...at(0.171, 0.076), ...blue, round: true })
      return
    }

    case 'EXPD': {
      part(0, 0.464, 0.432, 0.298, { ...at(-0.059, -0.048), ...metal })
      part(0.227, 0.718, 0.201, 0.279, { ...at(-0.17, -0.069), ...blue })
      part(0, 1, 0.187, 0.281, { ...at(0.154, -0.061), ...{ ...stone, skin: s.rack } })
      part(0.642, 0.789, 0.449, 0.164, { ...at(-0.029, 0.019), ...glass })
      part(0.758, 0.891, 0.296, 0.161, { ...at(0.037, 0.103), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.207 + 0.041 * k, 0.137, 0.158, { ...at(-0.038 + 0.157 * k, 0.11), ...blue })
      if (!simple) part(0.182, 0.269, 0.476, 0.18, { ...at(-0.052, 0.046), ...ivory })
      if (!simple) part(0.554, 0.668, 0.233, 0.111, { ...at(0.014, 0.015), ...red })
      if (!simple) part(0.931, 0.982, 0.213, 0.315, { ...at(0.153, -0.073), ...lattice })
      return
    }

    case 'FISV': {
      part(0, 0.638, 0.189, 0.386, { ...at(-0.177, -0.034), ...sand })
      part(0, 1, 0.275, 0.281, { ...at(0.141, -0.048), ...glass })
      part(0.28, 0.431, 0.452, 0.198, { ...at(0.012, -0.03), ...amber })
      part(0, 0.333, 0.279, 0.151, { ...at(0.132, 0.136), ...clear, yaw: -0.142 })
      if (!simple) part(0.051, 0.551, 0.156, 0.143, { ...at(-0.181, 0.117), ...red })
      if (!simple) part(0.316, 0.925, 0.058, 0.186, { ...at(0.231, 0.012), ...metal })
      if (!simple) part(0.863, 0.932, 0.267, 0.118, { ...at(0.127, 0.074), ...blue })
      if (!simple) part(0.278, 0.356, 0.271, 0.084, { ...at(-0.105, 0.083), ...amber })
      if (!simple) part(0.292, 0.363, 0.322, 0.16, { ...at(0.133, 0.154), ...ivory, yaw: -0.142 })
      return
    }

    case 'TECK': {
      part(0, 0.756, 0.289, 0.266, {
        ...at(-0.137, -0.06),
        ...amber,
        round: true,
        profile: taper(0.671),
      })
      part(0, 1, 0.147, 0.171, { ...at(0.179, -0.018), ...metal, round: true })
      part(0.582, 0.664, 0.407, 0.126, { ...at(-0.007, -0.036), ...{ ...metal, skin: s.truss } })
      part(0, 0.285, 0.52, 0.202, { ...at(0.028, 0.085), ...stone })
      if (!simple)
        part(0.724, 0.831, 0.201, 0.189, { ...at(-0.137, -0.062), ...stone, round: true })
      if (!simple)
        part(0.788, 0.864, 0.193, 0.212, {
          ...at(0.182, -0.013),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.185, 0.326, 0.117, 0.191, {
            ...at(-0.018 + 0.132 * k, 0.106),
            ...metal,
            yaw: 0.138,
          })
      if (!simple)
        part(0.311, 0.389, 0.281, 0.29, {
          ...at(-0.129, -0.052),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0, 0.478, 0.123, 0.154, {
          ...at(0.064, -0.118),
          ...{ ...stone, skin: s.rack },
          round: true,
        })
      return
    }

    case 'MSTR': {
      part(0, 0.518, 0.176, 0.283, { ...at(-0.178, 0.025), ...glass, yaw: 0.283 })
      part(0, 0.757, 0.216, 0.331, {
        ...at(-0.009, -0.054),
        ...{ ...stone, skin: s.rack },
        yaw: 0.04,
      })
      part(0, 1, 0.192, 0.283, { ...at(0.173, 0.006), ...stone, yaw: -0.301 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.338 + 0.224 * k, 0.48 + 0.224 * k, 0.139, 0.145, {
            ...at(0.015 + 0.138 * k, 0.093 + 0.036 * k),
            ...amber,
          })
      if (!simple) part(0.513, 0.629, 0.159, 0.076, { ...at(-0.028, 0.093), ...glass })
      if (!simple) part(0.151, 0.228, 0.419, 0.149, { ...at(-0.032, 0.064), ...blue })
      if (!simple)
        part(0.833, 0.918, 0.227, 0.243, { ...at(0.156, 0.044), ...lattice, yaw: -0.302 })
      if (!simple) part(0.519, 0.946, 0.041, 0.211, { ...at(0.241, 0.032), ...amber, yaw: -0.301 })
      if (!simple) part(0, 0.368, 0.414, 0.156, { ...at(-0.035, -0.139), ...stone })
      return
    }

    case 'JBL': {
      part(0, 0.635, 0.386, 0.26, { ...at(-0.092, -0.083), ...ivory })
      part(0, 0.443, 0.196, 0.232, { ...at(-0.175, 0.05), ...glass })
      part(0, 0.291, 0.251, 0.251, { ...at(0.142, 0.057), ...blue })
      for (const k of [-1, 0, 1])
        part(0.269, 0.884 + 0.116 * k, 0.059, 0.074, {
          ...at(0.137 + 0.064 * k, 0.061 - 0.031 * k),
          ...metal,
          round: true,
        })
      if (!simple)
        part(0.623, 0.706, 0.26, 0.223, { ...at(0.141, 0.061), ...clear, round: true, ring: true })
      if (!simple) part(0.412, 0.489, 0.34, 0.139, { ...at(-0.104, 0.036), ...pool })
      if (!simple) part(0.557, 0.66, 0.395, 0.253, { ...at(-0.086, -0.064), ...clear })
      if (!simple) part(0.774, 0.847, 0.084, 0.083, { ...at(0.206, 0.025), ...blue, round: true })
      if (!simple) part(0, 0.102, 0.238, 0.083, { ...at(-0.043, 0.138), ...ivory })
      return
    }

    case 'EIX': {
      part(0, 0.953, 0.24, 0.305, { ...at(-0.144, -0.061), ...stone, yaw: 0.071 })
      part(0.866, 1, 0.213, 0.281, { ...at(-0.142, -0.057), ...pool, yaw: 0.071 })
      part(0, 0.662, 0.223, 0.313, { ...at(0.015, -0.036), ...sand })
      part(0, 0.357, 0.191, 0.297, { ...at(0.167, -0.048), ...metal })
      part(0, 0.269, 0.202, 0.202, { ...at(0.169, 0.115), ...glass, round: true })
      if (!simple) part(0.547, 0.955, 0.085, 0.071, { ...at(-0.044, 0.073), ...pool })
      if (!simple) part(0.56, 0.68, 0.173, 0.139, { ...at(0.01, 0.08), ...pool })
      if (!simple) part(0.255, 0.661, 0.074, 0.083, { ...at(0.099, 0.06), ...pool })
      if (!simple) part(0.303, 0.363, 0.141, 0.131, { ...at(0.134, 0.074), ...pool })
      if (!simple) part(0.236, 0.31, 0.196, 0.188, { ...at(0.17, 0.132), ...metal, round: true })
      if (!simple) part(0, 0.235, 0.188, 0.171, { ...at(-0.18, 0.111), ...planted })
      return
    }

    case 'IOT': {
      part(0, 0.539, 0.376, 0.259, { ...at(-0.106, -0.096), ...stone })
      part(0.48, 0.737, 0.26, 0.216, { ...at(-0.132, -0.079), ...glass, yaw: 0.13 })
      part(0, 0.955, 0.118, 0.13, { ...at(0.18, 0.083), ...blue })
      part(0.914, 1, 0.164, 0.167, { ...at(0.182, 0.083), ...pool, round: true })
      part(0, 0.163, 0.434, 0.256, { ...at(0.042, 0.059), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.135, 0.183, 0.37, 0.051, { ...at(0.016, 0.081 + 0.061 * n), ...blue, yaw: -0.061 })
      if (!simple)
        for (const n of signs)
          part(0.136, 0.19, 0.175, 0.048, { ...at(-0.152, 0.042 + 0.06 * n), ...clear, yaw: 0.695 })
      if (!simple) part(0.146, 0.232, 0.094, 0.058, { ...at(0.076, 0.145), ...red })
      if (!simple) part(0.153, 0.206, 0.124, 0.063, { ...at(-0.051, 0.027), ...ivory })
      if (!simple)
        part(0.607, 0.647, 0.156, 0.137, { ...at(0.185, 0.083), ...ivory, round: true, ring: true })
      return
    }

    case 'BBDO': {
      part(0, 1, 0.504, 0.149, { ...at(0.001, -0.134), ...red })
      part(0, 0.713, 0.152, 0.25, { ...at(-0.183, 0.033), ...sand })
      part(0, 0.452, 0.138, 0.306, { ...at(0.185, 0.048), ...red })
      part(0, 0.095, 0.301, 0.253, { ...at(-0.001, 0.003), ...planted })
      if (!simple) part(0.187, 0.264, 0.289, 0.134, { ...at(-0.116, 0.133), ...ivory, yaw: -0.183 })
      if (!simple) part(0, 0.217, 0.049, 0.07, { ...at(-0.011, 0.153), ...metal })
      if (!simple)
        part(0.072, 0.227, 0.118, 0.123, {
          ...at(0.009, 0.022),
          ...planted,
          round: true,
          profile: taper(0.383),
        })
      if (!simple) part(0.808, 0.885, 0.531, 0.191, { ...at(-0.004, -0.122), ...stone })
      if (!simple) part(0.345, 0.397, 0.168, 0.243, { ...at(0.193, 0.067), ...ivory })
      if (!simple) part(0.546, 0.694, 0.324, 0.086, { ...at(-0.014, -0.082), ...lattice })
      return
    }

    case 'PPL': {
      part(0, 0.218, 0.493, 0.372, { ...at(0.005, 0.003), ...sand })
      part(0.151, 0.419, 0.406, 0.316, { ...at(0, -0.005), ...ivory })
      part(0.366, 0.779, 0.266, 0.276, { ...at(0, -0.01), ...sand })
      part(0.742, 0.914, 0.225, 0.224, { ...at(0, -0.01), ...ivory, profile: taper(0.614) })
      part(0.881, 1, 0.103, 0.129, { ...at(0, -0.01), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.218, 0.811 - 0.054 * Math.abs(k), 0.031, 0.056, {
            ...at(0.087 * k, 0.127),
            ...ivory,
          })
      if (!simple)
        for (const n of signs)
          part(0.244, 0.607, 0.049, 0.181, { ...at(0.146 * n, 0.004), ...metal })
      if (!simple) part(0.076, 0.293, 0.114, 0.209, { ...at(-0.001, 0.102), ...stone })
      if (!simple) part(0.686, 0.731, 0.301, 0.281, { ...at(0, -0.006), ...ivory })
      if (!simple) part(0.898, 0.931, 0.154, 0.138, { ...at(0, -0.01), ...metal })
      return
    }

    case 'HPQ': {
      part(0, 1, 0.241, 0.225, { ...at(-0.123, -0.096), ...blue })
      part(0, 0.865, 0.193, 0.243, { ...at(0.087, -0.055), ...glass })
      part(0, 0.273, 0.271, 0.212, { ...at(0.109, 0.105), ...sand })
      part(0.249, 0.371, 0.294, 0.233, {
        ...at(0.109, 0.106),
        ...metal,
        profile: taper(0.198, 0.944),
      })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.59 + 0.156 * k, 0.683 + 0.156 * k, 0.289, 0.285, {
            ...at(0.092 + 0.045 * k, -0.065),
            ...ivory,
            yaw: 0.083,
          })
      if (!simple) part(0.02, 0.199, 0.156, 0.042, { ...at(0.11, 0.21), ...stone })
      if (!simple) part(0, 0.051, 0.211, 0.19, { ...at(-0.111, 0.134), ...planted })
      if (!simple) part(0.81, 0.912, 0.226, 0.074, { ...at(-0.116, 0.002), ...clear })
      if (!simple) part(0.19, 0.726, 0.063, 0.066, { ...at(-0.175, 0.009), ...pool })
      return
    }
    default:
      plan satisfies never
  }
}
