import type { SolsticeStudiesPlan } from './solsticeSites'
import type { SiteParts } from './siteParts'
export function solsticeShape(plan: SolsticeStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    rail,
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
    case '6178.HK': {
      part(0, 0.961, 0.442, 0.411, { ...at(0.047, -0.053), ...glass })
      for (const n of signs)
        part(0, 1, 0.079, 0.326, { panel: 'sidePier', ...at(0.237 * n, 0.035), ...stone })
      part(0.935, 1, 0.507, 0.377, { ...at(0.005, -0.086), ...metal })
      part(0.722, 0.851, 0.297, 0.227, { ...at(0.022, 0.193), ...amber })
      if (!simple) part(0.745, 0.826, 0.276, 0.042, { ...at(0.022, 0.307), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.032, 0.68, 0.024, 0.017, { ...at(k * 0.128, 0.157), ...metal })
      if (!simple) part(0, 0.126, 0.626, 0.395, { ...at(0.036, 0.118), ...clear })
      return
    }

    case '1618.HK': {
      part(0, 0.863, 0.237, 0.489, { ...at(0.01, 0.015), ...clear })
      for (const n of signs)
        part(0, 0.663, 0.361, 0.138, { ...at(n * 0.219, 0.039), ...metal, yaw: n * 0.522 })
      for (const n of signs)
        part(0, 1, 0.129, 0.337, {
          ...at(n * 0.311, -0.065),
          ...lattice,
          yaw: n * 0.064,
          profile: taper(0.594, 0.718),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.265, 0.056, 0.078, { ...at(k * 0.079, 0.263), ...glass })
      if (!simple) part(0.814, 0.907, 0.267, 0.206, { ...at(0.012, 0.176), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.346, 0.42, 0.191, 0.165, { ...at(n * 0.234, 0.135), ...lattice })
      return
    }

    case '3396.HK': {
      part(0, 0.601, 0.331, 0.57, { ...at(-0.183, -0.106), ...stone })
      part(0.578, 1, 0.288, 0.394, { ...at(-0.157, -0.064), ...lattice })
      part(0, 0.497, 0.463, 0.155, { ...at(0.013, -0.215), ...glass })
      part(0, 0.324, 0.368, 0.123, { ...at(0.174, 0.267), ...ivory })
      part(0.22, 0.346, 0.117, 0.535, { ...at(0.253, 0.022), ...clear })
      part(0, 0.052, 0.467, 0.442, { ...at(0, 0.024), ...planted })
      if (!simple) part(0.356, 0.618, 0.209, 0.192, { ...at(0.21, -0.206), ...lattice })
      if (!simple) part(0, 0.141, 0.322, 0.176, { ...at(-0.097, 0.214), ...metal })
      if (!simple)
        part(0.026, 0.066, 0.182, 0.243, { ...at(0.048, 0.048), ...pool, exposedTop: true })
      return
    }

    case '0552.HK': {
      part(0, 0.79, 0.412, 0.442, { ...at(-0.049, -0.041), ...lattice })
      part(0.778, 1, 0.294, 0.186, { ...at(0.085, -0.079), ...stone, cap: s.vent })
      part(0, 0.911, 0.07, 0.067, { ...at(0.227, 0.101), ...amber, round: true })
      part(0, 0.915, 0.053, 0.056, { ...at(0.327, 0.036), ...blue, round: true })
      part(0.841, 0.911, 0.23, 0.071, { ...at(0.15, 0.099), ...amber })
      if (!simple) part(0.847, 0.919, 0.111, 0.206, { ...at(0.302, -0.023), ...blue })
      if (!simple) part(0.847, 0.92, 0.328, 0.09, { ...at(0.164, -0.094), ...blue })
      if (!simple) part(0, 0.214, 0.809, 0.497, { ...at(-0.016, -0.019), ...metal })
      if (!simple) part(0.11, 0.402, 0.218, 0.122, { ...at(0.107, 0.226), ...clear })
      return
    }

    case '1199.HK': {
      for (const n of signs)
        part(0, 0.903, 0.071, 0.221, { ...at(n * 0.161, -0.089), ...{ ...metal, skin: s.truss } })
      part(0.868, 0.972, 0.453, 0.192, { ...at(0, -0.089), ...metal })
      part(0.806, 0.911, 0.112, 0.79, { ...at(-0.044, 0.002), ...{ ...blue, skin: s.cooler } })
      part(0.793, 1, 0.139, 0.124, { ...at(-0.042, -0.197), ...glass })
      part(0, 0.069, 0.703, 0.52, { ...at(0, 0.139), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs)
          part(0.479, 0.813, 0.018, 0.019, { ...at(-0.039 + 0.029 * n, 0.276), ...stone })
      if (!simple) part(0.406, 0.496, 0.245, 0.119, { ...at(-0.042, 0.276), ...amber })
      if (!simple) part(0.273, 0.417, 0.235, 0.104, { ...at(-0.045, 0.277), ...blue })
      if (!simple) part(0.053, 0.107, 0.401, 0.339, { ...at(-0.031, 0.106), ...metal })
      if (!simple) part(0.085, 0.168, 0.274, 0.105, { ...at(-0.007, 0.172), ...stone })
      if (!simple) part(0.148, 0.221, 0.057, 0.094, { ...at(0.096, 0.177), ...clear })
      return
    }

    case '3360.HK': {
      part(0, 1, 0.619, 0.435, { ...at(0, -0.061), ...lattice })
      part(0.279, 0.762, 0.327, 0.059, { ...at(0, 0.142), ...stone })
      part(0, 0.075, 0.634, 0.202, { ...at(0, 0.231), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.034, 0.966, 0.027, 0.075, { ...at(0.112 * n, 0.19), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.48 + 0.155 * n, 0.517 + 0.155 * n, 0.642, 0.076, { ...at(0, 0.188), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.389 + 0.31 * k, 0.598 + 0.31 * k, 0.176, 0.039, {
              ...at(0.221 * n, 0.174),
              ...clear,
            })
      if (!simple)
        for (const n of signs)
          part(0.399 + 0.31 * n, 0.594 + 0.31 * n, 0.183, 0.018, { ...at(0, 0.157), ...glass })
      return
    }

    case '0290.HK': {
      part(0, 0.449, 0.539, 0.451, { ...at(-0.029, -0.041), ...sand })
      part(0.423, 0.72, 0.424, 0.407, { ...at(0.011, -0.072), ...lattice })
      part(0.709, 0.734, 0.471, 0.449, { ...at(0.014, -0.074), ...amber })
      part(0.73, 1, 0.421, 0.413, { ...at(0.011, -0.072), ...glass })
      if (!simple) part(0, 0.152, 0.58, 0.269, { ...at(-0.014, 0.194), ...clear })
      if (!simple) part(0.416, 0.933, 0.016, 0.078, { ...at(0.183, 0.122), ...metal })
      if (!simple) part(0.371, 0.966, 0.019, 0.074, { ...at(-0.195, 0.128), ...ivory })
      return
    }

    case '2386.HK': {
      part(0, 0.536, 0.638, 0.416, { ...at(0.008, -0.107), ...lattice })
      for (const n of signs)
        part(0.491, 0.964 + 0.036 * n, 0.114, 0.114, {
          ...at(n * 0.123, -0.123),
          ...stone,
          round: true,
          profile: taper(0.617),
        })
      part(0, 0.39, 0.624, 0.204, { panel: 'frontFin', ...at(0.025, 0.101), ...metal })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.114, 0.376, 0.048, 0.077, { ...at(0.116 * i, 0.223), ...amber, round: true })
      if (!simple)
        for (const n of signs)
          part(0.795, 0.853, 0.113, 0.114, { ...at(n * 0.123, -0.123), ...ivory, round: true })
      if (!simple) part(0.067, 0.483, 0.119, 0.352, { ...at(-0.317, -0.023), ...sand })
      if (!simple) part(0.36, 0.424, 0.701, 0.201, { ...at(0.022, 0.104), ...stone })
      return
    }

    case '0960.HK': {
      part(0, 1, 0.175, 0.484, { ...at(-0.233, -0.1), ...lattice, cap: s.garden })
      part(0, 0.778, 0.451, 0.193, { ...at(0.042, -0.224), ...sand })
      part(0, 0.548, 0.198, 0.405, { ...at(0.249, 0.012), ...glass })
      part(0, 0.333, 0.398, 0.203, { ...at(0.148, 0.216), ...ivory })
      part(0, 0.107, 0.39, 0.307, { ...at(-0.13, 0.206), ...metal })
      if (!simple) part(0.508, 0.566, 0.202, 0.275, { ...at(0.208, 0.037), ...planted })
      if (!simple) part(0.73, 0.792, 0.318, 0.166, { ...at(-0.016, -0.161), ...planted })
      if (!simple) part(0.493, 0.578, 0.279, 0.252, { ...at(-0.179, 0.091), ...ivory })
      if (!simple) part(0.311, 0.367, 0.36, 0.076, { ...at(0.129, 0.251), ...planted })
      return
    }

    case '3347.HK': {
      part(0, 1, 0.411, 0.462, { ...at(0, -0.014), ...clear })
      part(0.412, 0.579, 0.647, 0.527, { ...at(-0.084, 0.041), ...ivory })
      part(0.577, 0.727, 0.568, 0.504, { ...at(0.107, -0.046), ...ivory })
      if (!simple) part(0.706, 0.768, 0.431, 0.25, { ...at(0.134, -0.084), ...planted })
      if (!simple) part(0.445, 0.544, 0.497, 0.047, { ...at(-0.058, 0.312), ...glass })
      if (!simple) part(0.615, 0.683, 0.034, 0.369, { ...at(0.393, -0.024), ...lattice })
      if (!simple) part(0.145, 0.398, 0.19, 0.11, { ...at(0.109, 0.193), ...metal })
      return
    }

    case '0683.HK': {
      part(0, 1, 0.619, 0.235, { panel: 'frontBand', ...at(-0.034, -0.214), ...stone })
      part(0, 0.783, 0.183, 0.327, { ...at(-0.217, 0.021), ...lattice, yaw: -0.294 })
      part(0, 0.929, 0.214, 0.347, { ...at(0.001, 0.059), ...glass })
      part(0, 0.861, 0.201, 0.357, { ...at(0.226, 0.019), ...clear, yaw: 0.264 })
      if (!simple) part(0, 0.177, 0.643, 0.148, { ...at(-0.007, 0.211), ...metal })
      if (!simple) part(0, 0.022, 0.487, 0.17, { ...at(0.05, 0.276), ...pool, exposedTop: true })
      if (!simple) part(0.712, 0.976, 0.328, 0.17, { ...at(0.03, -0.109), ...blue })
      if (!simple) part(0.023, 0.144, 0.214, 0.136, { ...at(-0.215, 0.217), ...planted })
      return
    }

    case '1044.HK': {
      part(0, 1, 0.35, 0.35, { ...at(-0.181, -0.031), ...ivory, round: true, ring: true })
      part(0, 0.67, 0.31, 0.31, { ...at(0.192, -0.038), ...ivory, round: true, ring: true })
      part(0, 0.817, 0.573, 0.182, { ...at(0.034, -0.244), ...lattice })
      part(0.276, 0.358, 0.494, 0.159, { ...at(0, 0.153), ...ivory })
      if (!simple) part(0.28, 0.331, 0.077, 0.343, { ...at(0.23, 0.066), ...ivory })
      if (!simple) part(0.11, 0.331, 0.219, 0.104, { ...at(-0.156, 0.214), ...metal })
      if (!simple)
        for (const n of signs) part(0, 0.104, 0.379, 0.502, { ...at(0.196 * n, 0.043), ...glass })
      return
    }

    case '2648.HK': {
      part(0, 0.732, 0.189, 0.514, { ...at(-0.25, -0.056), ...{ ...metal, skin: s.truss } })
      part(0, 1, 0.36, 0.181, { ...at(0.001, -0.229), ...glass, cap: s.vent })
      part(0, 0.85, 0.194, 0.579, { ...at(0.236, -0.034), ...{ ...blue, skin: s.cooler } })
      part(0, 0.152, 0.673, 0.373, { ...at(0, 0.175), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.165 + 0.153 * k, 0.271 + 0.153 * k, 0.18, 0.097, {
              ...at(n * 0.22, 0.252 + 0.03 * n),
              ...lattice,
            })
      if (!simple)
        for (const n of signs)
          part(0.142, 0.299, 0.088, 0.151, { ...at(0.053 * n, 0.213), ...blue })
      if (!simple) part(0.117, 0.418, 0.351, 0.328, { ...at(0.061, -0.181), ...stone })
      return
    }

    case '6979.HK': {
      part(0, 0.584, 0.685, 0.264, { ...at(0, -0.184), ...sand })
      part(0.55, 0.778, 0.698, 0.294, { ...at(0, -0.19), ...stone, profile: taper(0.837, 0.344) })
      part(0.651, 1, 0.394, 0.234, { ...at(-0.088, -0.195), ...red, profile: taper(0.764, 0.214) })
      part(0, 0.127, 0.688, 0.304, { ...at(0, 0.107), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.109, 0.391, 0.2, 0.2, {
            ...at(0.209 * k, 0.138),
            ...sand,
            round: true,
            profile: taper(0.611),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.376, 0.438, 0.144, 0.144, { ...at(0.209 * k, 0.138), ...red, round: true })
      if (!simple) part(0.097, 0.408, 0.273, 0.095, { ...at(0.083, -0.056), ...amber })
      return
    }

    case '9688.HK': {
      part(0, 0.881, 0.323, 0.312, { ...at(-0.163, -0.102), ...ivory })
      part(0, 0.581, 0.153, 0.303, { ...at(-0.287, 0.08), ...lattice })
      part(0, 1, 0.318, 0.318, { ...at(0.202, -0.052), ...glass, round: true })
      part(0, 0.156, 0.478, 0.192, { ...at(0.063, 0.049), ...metal })
      part(0, 0.052, 0.52, 0.219, { ...at(0.05, 0.227), ...pool, exposedTop: true })
      if (!simple) part(0.441, 0.544, 0.348, 0.122, { ...at(-0.04, 0.018), ...clear })
      if (!simple) part(0.925, 0.996, 0.258, 0.26, { ...at(0.213, -0.055), ...metal, round: true })
      if (!simple) part(0, 0.183, 0.185, 0.149, { ...at(-0.217, 0.17), ...stone })
      return
    }

    case '9607.HK': {
      part(0, 0.412, 0.579, 0.583, { ...at(0.047, 0.054), ...stone, round: true })
      part(0.383, 0.559, 0.494, 0.496, { ...at(0.047, 0.054), ...blue, round: true })
      part(0, 1, 0.388, 0.109, { ...at(-0.164, -0.208), ...amber })
      part(0, 0.775, 0.117, 0.435, { ...at(-0.28, 0.036), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.415 + 0.042 * k, 0.433 + 0.042 * k, 0.56, 0.561, {
            ...at(0.048, 0.051),
            ...metal,
            round: true,
          })
      if (!simple) part(0, 0.728, 0.229, 0.258, { ...at(0.201, -0.127), ...lattice })
      if (!simple) part(0.542, 0.568, 0.403, 0.418, { ...at(0.057, 0.039), ...pool, round: true })
      return
    }

    case '0995.HK': {
      part(0, 0.321, 0.212, 0.689, { ...at(-0.127, -0.045), ...stone })
      part(0, 0.42, 0.21, 0.701, { ...at(0.121, 0.042), ...metal })
      for (const n of signs)
        part(0.185, 0.932, 0.048, 0.074, { ...at(n * 0.231, 0.176), ...lattice })
      part(0.902, 1, 0.656, 0.196, { ...at(0, 0.173), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.213, 0.532, 0.045, 0.209, { ...at(0.149 * k, 0.176), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.294 + 0.05 * n, 0.369 + 0.05 * n, 0.065, 0.487, {
            ...at(n * 0.118, 0.036),
            ...rail,
          })
      if (!simple) part(0, 0.159, 0.133, 0.437, { ...at(-0.301, -0.121), ...planted })
      if (!simple) part(0.858, 0.949, 0.472, 0.115, { ...at(0.002, 0.177), ...amber })
      return
    }

    case '6166.HK': {
      part(0, 1, 0.584, 0.259, { ...at(0.025, -0.167), ...lattice })
      part(0, 0.522, 0.667, 0.278, { ...at(0, 0.106), ...metal })
      for (const n of signs)
        part(0.49, 0.787, 0.179, 0.172, { ...at(0.135 * n, 0.094), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.781, 0.866, 0.093, 0.09, { ...at(0.135 * n, 0.094), ...pool, round: true })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.885, 0.978, 0.053, 0.338, { ...at(0.109 * i, -0.144), ...stone })
      if (!simple) part(0.112, 0.389, 0.416, 0.051, { ...at(0.05, 0.238), ...clear })
      return
    }

    case '2232.HK': {
      part(0, 1, 0.221, 0.453, { ...at(0.179, -0.111), ...glass, cap: s.solar })
      part(0, 0.566, 0.593, 0.302, { ...at(-0.05, 0.121), ...blue, cap: s.solar })
      part(0, 0.739, 0.308, 0.24, { ...at(-0.192, -0.15), ...lattice, cap: s.solar })
      part(0.43, 0.468, 0.638, 0.184, { ...at(-0.043, 0.216), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.033, 0.391, 0.149, 0.067, { ...at(-0.068 + 0.197 * n, 0.277), ...clear })
      if (!simple) part(0.117, 0.147, 0.655, 0.036, { ...at(-0.032, 0.298), ...ivory })
      return
    }

    case '0564.HK': {
      for (const n of signs)
        for (const j of signs)
          part(0, 0.893 + 0.039 * j, 0.087, 0.109, {
            ...at(n * 0.216, j * 0.133),
            ...metal,
            round: true,
          })
      part(0.807, 0.915, 0.678, 0.288, { ...at(0, -0.112), ...blue, yaw: -0.134 })
      part(0.881, 1, 0.674, 0.212, { ...at(0, 0.14), ...blue, yaw: -0.134 })
      if (!simple) part(0, 0.174, 0.663, 0.478, { ...at(0.016, -0.03), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.151, 0.476, 0.126, 0.126, { ...at(0.221 * n, 0.134), ...amber, round: true })
      return
    }

    case '0631.HK': {
      part(0, 0.412, 0.44, 0.456, { ...at(-0.049, 0.037), ...lattice })
      part(0.396, 0.641, 0.268, 0.269, { ...at(-0.069, 0.063), ...stone, round: true })
      part(0.632, 1, 0.364, 0.363, {
        ...at(-0.069, 0.063),
        ...metal,
        round: true,
        profile: taper(0.377),
      })
      part(0, 0.677, 0.178, 0.365, { ...at(0.246, -0.124), ...glass })
      if (!simple)
        for (let i = 0; i < 6; i++)
          part(0.645, 0.761, 0.089, 0.089, {
            ...at(-0.069 + 0.166 * Math.cos(i * 1.047), 0.063 + 0.166 * Math.sin(i * 1.047)),
            ...amber,
            yaw: 0.376 * i,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.827, 0.949, 0.098, 0.097, {
            ...at(-0.069 + 0.095 * Math.cos(k * 2.094), 0.063 + 0.095 * Math.sin(k * 2.094)),
            ...stone,
            yaw: 0.449 * k,
          })
      if (!simple) part(0.048, 0.223, 0.187, 0.252, { ...at(0.203, 0.081), ...sand })
      return
    }

    case '9896.HK': {
      part(0, 0.294, 0.62, 0.503, { ...at(0, 0), ...ivory })
      part(0.291, 0.616, 0.554, 0.491, { ...at(-0.02, -0.017), ...sand, yaw: -0.151 })
      part(0.609, 0.931, 0.509, 0.441, { ...at(0, 0.029), ...ivory, yaw: 0.149 })
      part(0, 0.986, 0.083, 0.604, { ...at(-0.009, 0.002), ...red })
      part(0, 1, 0.711, 0.076, { ...at(0.002, -0.028), ...red })
      if (!simple) part(0, 0.218, 0.205, 0.091, { ...at(-0.209, 0.273), ...glass })
      if (!simple) part(0.354, 0.509, 0.263, 0.098, { ...at(0.096, 0.239), ...clear })
      if (!simple) part(0.65, 0.891, 0.116, 0.127, { ...at(0.065, 0.236), ...amber })
      return
    }

    case '0867.HK': {
      part(0, 1, 0.451, 0.377, { ...at(0.039, -0.097), ...glass })
      for (const k of [-1, 0, 1])
        part(0.502 + 0.157 * k, 0.644 + 0.157 * k, 0.482, 0.293, {
          ...at(0.012 + 0.069 * k, 0.128),
          ...ivory,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.541 + 0.157 * k, 0.592 + 0.157 * k, 0.168, 0.043, {
            ...at(0.056 + 0.069 * k, 0.276),
            ...amber,
          })
      if (!simple) part(0.333, 0.821, 0.088, 0.362, { ...at(0.263, -0.081), ...stone })
      if (!simple) part(0, 0.124, 0.518, 0.461, { ...at(-0.045, 0.018), ...metal })
      return
    }

    case '2162.HK': {
      part(0, 1, 0.282, 0.432, { ...at(0.177, -0.103), ...lattice })
      part(0, 0.911, 0.348, 0.346, {
        ...at(-0.147, 0.052),
        ...clear,
        round: true,
        profile: taper(0.914),
      })
      for (const n of signs)
        part(0.488 + 0.209 * n, 0.531 + 0.209 * n, 0.467, 0.473, {
          ...at(-0.147, 0.052),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.886, 0.97, 0.22, 0.225, { ...at(-0.142, 0.052), ...ivory, round: true })
      if (!simple) part(0, 0.333, 0.233, 0.204, { ...at(0.095, 0.164), ...stone })
      if (!simple) part(0.453, 0.879, 0.126, 0.083, { ...at(0.171, 0.102), ...metal })
      return
    }

    case '3277.HK': {
      part(0, 1, 0.267, 0.291, { ...at(-0.195, -0.147), ...glass, cap: s.chip })
      part(0, 0.794, 0.261, 0.307, { ...at(0.191, 0.172), ...lattice })
      part(0, 0.238, 0.55, 0.52, { ...at(0, -0.004), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.223, 0.354, 0.143, 0.151, { ...at(0.169 * n, -0.168 * n), ...amber })
      if (!simple)
        for (const n of signs) part(0.219, 0.441, 0.147, 0.131, { ...at(0, 0.164 * n), ...blue })
      if (!simple) part(0.214, 0.489, 0.15, 0.141, { ...at(0, 0), ...pool })
      if (!simple) part(0.136, 0.404, 0.072, 0.151, { ...at(-0.171, 0.153), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
