import type { FlintStudiesPlan } from './flintSites'
import type { SiteParts } from './siteParts'
export function flintShape(plan: FlintStudiesPlan, model: SiteParts) {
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
    case '688629.SH': {
      part(0, 0.375, 0.668, 0.48, { ...at(0, 0), ...lattice })
      for (const n of signs) part(0.347, 0.836, 0.668, 0.131, { ...at(0, n * 0.188), ...blue })
      for (const n of signs) part(0.345, 0.941, 0.099, 0.305, { ...at(n * 0.296, 0.002), ...ivory })
      part(0.316, 1, 0.055, 0.054, { ...at(-0.162, -0.063), ...amber, round: true })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0.336, 0.894, 0.054, 0.044, { ...at(k * 0.081, 0.067), ...amber, round: true })
      if (!simple)
        for (const k of [-1, 0, 1, 2])
          part(0.336, 1, 0.055, 0.054, { ...at(k * 0.081, -0.063), ...amber, round: true })
      return
    }

    case '688809.SH': {
      part(0, 0.245, 0.614, 0.617, { ...at(-0.014, 0.083), ...blue, round: true })
      part(0, 0.894, 0.178, 0.156, { ...at(-0.211, -0.18), ...lattice })
      part(0.814, 1, 0.439, 0.305, { ...at(-0.091, -0.077), ...metal, yaw: -0.671 })
      part(0.687, 0.873, 0.474, 0.474, { ...at(0, 0.046), ...ivory, round: true, ring: true })
      part(0.519, 0.731, 0.047, 0.052, { ...at(0.107, 0.159), ...amber })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.394, 0.709, 0.044, 0.044, {
            ...at(0.193 * Math.cos(i * 0.7854), 0.046 + 0.193 * Math.sin(i * 0.7854)),
            ...amber,
            round: true,
            profile: flare(0.452),
          })
      if (!simple) part(0.233, 0.251, 0.519, 0.519, { ...at(-0.014, 0.083), ...clear, round: true })
      return
    }

    case '603228.SH': {
      part(0, 1, 0.163, 0.363, { ...at(-0.022, -0.052), ...amber })
      for (const n of signs)
        part(0, 0.889, 0.053, 0.053, { ...at(n * 0.256, 0.171), ...amber, round: true })
      part(0.483, 0.548, 0.673, 0.491, { ...at(0, 0.017), ...planted })
      part(0.817, 0.878, 0.672, 0.467, { ...at(0.023, 0.025), ...glass })
      if (!simple)
        for (let i = 1; i <= 7; i++)
          part(0.084 * i, 0.084 * i + 0.044, 0.65, 0.433, {
            ...at(i % 2 ? 0.042 : -0.045, 0.02),
            ...(i % 2 === 0 ? planted : blue),
          })
      if (!simple)
        for (const n of signs)
          part(0.048, 0.867, 0.048, 0.048, { ...at(n * 0.19, -0.132), ...amber, round: true })
      return
    }

    case '688783.SH': {
      part(0.342, 1, 0.372, 0.372, {
        ...at(-0.069, -0.054),
        ...metal,
        round: true,
        profile: taper(0.842),
      })
      part(0, 0.384, 0.545, 0.556, { ...at(-0.069, -0.054), ...glass })
      part(0.131, 0.176, 0.613, 0.621, { ...at(0.074, 0.116), ...blue, round: true })
      part(0.243, 0.286, 0.588, 0.587, { ...at(0.035, 0.067), ...metal, round: true })
      part(0, 0.574, 0.147, 0.216, { ...at(-0.292, -0.235), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.069 + 0.055 * k, 0.098 + 0.055 * k, 0.591, 0.595, {
            ...at(0.082 + 0.038 * k, 0.131 + 0.048 * k),
            ...clear,
            round: true,
          })
      if (!simple)
        part(0.886, 0.911, 0.354, 0.354, {
          ...at(-0.069, -0.054),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.417, 0.439, 0.39, 0.39, { ...at(-0.069, -0.054), ...amber, round: true, ring: true })
      return
    }

    case '300454.SZ': {
      part(0, 1, 0.233, 0.562, { ...at(-0.166, -0.036), ...stone })
      part(0, 0.867, 0.247, 0.478, { ...at(0.158, -0.087), ...glass })
      part(0, 0.725, 0.217, 0.447, { ...at(0.019, 0.017), ...clear })
      part(0, 0.805, 0.152, 0.385, { ...at(-0.258, -0.07), ...blue })
      part(0, 0.689, 0.154, 0.331, { panel: 'sidePier', ...at(0.257, -0.122), ...blue })
      if (!simple)
        for (const n of signs)
          part(0, 0.756 - 0.102 * n, 0.165, 0.191, { ...at(n * 0.257, 0.137), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0, 0.825 - 0.084 * n, 0.156, 0.164, { ...at(n * 0.194, 0.19), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.615 - 0.063 * n, 0.079, 0.104, { ...at(n * 0.098, 0.245), ...ivory })
      if (!simple) part(0.032, 0.172, 0.187, 0.097, { ...at(0, 0.302), ...clear })
      return
    }

    case '601788.SH': {
      for (const n of signs)
        part(0, 0.934 - 0.066 * n, 0.211, 0.438, { ...at(n * 0.19, 0.047 * n), ...ivory })
      part(0, 0.348, 0.553, 0.242, { ...at(0, -0.169), ...glass })
      part(0.186, 0.279, 0.527, 0.137, { ...at(0, 0.248), ...amber })
      part(0.346, 0.796, 0.147, 0.157, { ...at(0, -0.201), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.247, 0.878 - 0.061 * n, 0.154, 0.104, {
            ...at(n * 0.19, 0.223 + 0.051 * n),
            ...glass,
          })
      if (!simple)
        for (const n of signs)
          part(0.109, 0.826, 0.245, 0.113, { ...at(n * 0.188, 0.151 * n), ...sand })
      if (!simple)
        for (const n of signs) part(0, 0.212, 0.044, 0.077, { ...at(0.108 * n, 0.213), ...stone })
      return
    }

    case '300054.SZ': {
      part(0, 1, 0.189, 0.291, { ...at(-0.217, -0.137), ...glass })
      part(0, 0.527, 0.547, 0.541, { ...at(0.106, 0.126), ...sand, round: true })
      part(0, 0.249, 0.328, 0.332, { ...at(-0.181, 0.171), ...blue, round: true })
      part(0.768, 0.869, 0.153, 0.517, { ...at(-0.062, -0.023), ...metal, yaw: 0.913 })
      part(0.623, 0.769, 0.241, 0.241, { ...at(0.117, 0.093), ...ivory, round: true })
      if (!simple) part(0.51, 0.547, 0.478, 0.478, { ...at(0.106, 0.126), ...amber, round: true })
      if (!simple)
        part(0.53, 0.562, 0.445, 0.445, { ...at(0.106, 0.126), ...ivory, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.931, 0.996, 0.037, 0.216, { ...at(-0.209 + 0.059 * k, -0.22), ...stone })
      return
    }

    case '000301.SZ': {
      part(0, 0.796, 0.146, 0.138, { ...at(-0.252, -0.131), ...stone, round: true })
      part(0, 1, 0.167, 0.161, {
        ...at(0.009, -0.133),
        ...metal,
        round: true,
        profile: taper(0.786),
      })
      part(0, 0.684, 0.139, 0.135, { ...at(0.239, -0.103), ...sand, round: true })
      part(0.447, 0.53, 0.683, 0.058, { ...at(0, -0.176), ...glass })
      part(0.336, 0.411, 0.631, 0.062, { ...at(0, -0.084), ...amber })
      part(0, 0.271, 0.613, 0.146, { ...at(0, 0.071), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.315, 0.166, 0.161, { ...at(k * 0.201, 0.212), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.547, 0.572, 0.177, 0.171, { ...at(k * 0.23, -0.124), ...amber, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.253, 0.049, 0.134, { ...at(k * 0.216, 0.277), ...metal })
      return
    }

    case '688249.SH': {
      part(0, 0.914, 0.494, 0.314, { ...at(0, -0.134), ...lattice })
      for (const n of signs) part(0, 1, 0.099, 0.273, { ...at(n * 0.226, 0.072), ...ivory })
      part(0.839, 0.91, 0.486, 0.481, { ...at(0.003, 0.119), ...blue, round: true })
      part(0.423, 0.496, 0.486, 0.491, { ...at(0.005, 0.031), ...pool, round: true })
      part(0, 0.186, 0.509, 0.435, { ...at(0, 0.001), ...stone })
      if (!simple)
        for (const i of [0, 1, 2, 4, 5, 6])
          part(0.202 + 0.089 * i, 0.245 + 0.089 * i, 0.489, 0.489, {
            ...at(0, 0.044),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.069, 0.967, 0.033, 0.111, { ...at(n * 0.226, 0.149), ...blue })
      return
    }

    case '601168.SH': {
      part(0, 1, 0.26, 0.31, { ...at(-0.217, -0.156), ...lattice })
      part(0, 0.681, 0.254, 0.366, { ...at(0.018, -0.095), ...sand })
      part(0, 0.351, 0.293, 0.36, { ...at(0.193, 0.049), ...metal })
      part(0, 0.309, 0.336, 0.328, { ...at(0.136, 0.231), ...amber, round: true })
      part(0.572, 0.746, 0.264, 0.153, { ...at(-0.094, -0.126), ...stone, yaw: -0.304 })
      part(0.262, 0.348, 0.138, 0.357, { ...at(0.084, 0.102), ...ivory, yaw: 0.611 })
      if (!simple)
        for (const n of signs)
          part(0.302, 0.359, 0.213, 0.237, {
            ...at(n * 0.144 + 0.049, 0.214),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.274 - 0.041 * k, 0.104, 0.146, { ...at(-0.256 + k * 0.091, 0.051), ...sand })
      return
    }

    case '601607.SH': {
      for (const n of signs)
        part(0, 0.914 + 0.086 * n, 0.209, 0.419, { ...at(n * 0.234, -0.118), ...ivory })
      part(0.58, 0.766, 0.327, 0.146, { ...at(0, -0.184), ...clear })
      part(0.128, 0.349, 0.58, 0.214, { ...at(-0.033, 0.052), ...blue })
      part(0, 0.289, 0.396, 0.23, { ...at(0.133, 0.208), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.226, 0.836 + n * 0.084, 0.15, 0.076, { ...at(n * 0.232, 0.097), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.241, 0.61, 0.259, 0.139, { ...at(n * 0.228, -0.187), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.215, 0.057, 0.069, { ...at(k * 0.093 + 0.127, 0.319), ...ivory })
      if (!simple) part(0, 0.342, 0.1, 0.164, { ...at(-0.134, 0.168), ...blue })
      return
    }

    case '000630.SZ': {
      part(0, 1, 0.247, 0.262, {
        ...at(-0.17, -0.092),
        ...sand,
        round: true,
        profile: taper(0.745),
      })
      part(0, 0.863, 0.231, 0.233, {
        ...at(0.164, 0.041),
        ...amber,
        round: true,
        profile: taper(0.783),
      })
      part(0.575, 0.687, 0.487, 0.15, { ...at(0, -0.046), ...metal, yaw: -0.363 })
      part(0.278, 0.338, 0.113, 0.373, { ...at(0.178, 0.186), ...amber })
      part(0, 0.39, 0.532, 0.493, { ...at(-0.116, -0.008), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.425, 0.464, 0.248, 0.254, {
            ...at(n * 0.17, 0.065 * n - 0.02),
            ...stone,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.722, 0.76, 0.23, 0.241, {
            ...at(n * 0.17, 0.065 * n - 0.02),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.284, 0.167, 0.119, { ...at(0.171, 0.292), ...stone })
      if (!simple) part(0, 0.636, 0.098, 0.165, { ...at(-0.29, 0.208), ...glass })
      return
    }

    case '601808.SH': {
      part(0, 0.067, 0.734, 0.67, { ...at(0, 0), ...pool })
      for (const n of signs) part(0, 0.364, 0.134, 0.629, { ...at(n * 0.29, 0), ...blue })
      for (const n of signs)
        part(0.311, 0.945, 0.077, 0.094, { ...at(n * 0.287, -0.106), ...amber })
      part(0.9, 1, 0.729, 0.143, { ...at(0, -0.1), ...amber })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.035, 0.328, 0.098, 0.113, { ...at(n * 0.188, k * 0.191), ...metal })
      if (!simple) part(0.305, 0.416, 0.502, 0.562, { ...at(0.016, -0.024), ...lattice })
      if (!simple) part(0.471, 0.941, 0.043, 0.053, { ...at(0, -0.097), ...stone })
      if (!simple) part(0.433, 0.567, 0.087, 0.086, { ...at(0, -0.104), ...red })
      return
    }

    case '301638.SZ': {
      part(0, 1, 0.129, 0.167, { ...at(-0.224, 0), ...glass })
      part(0, 0.776, 0.127, 0.176, { ...at(0.224, 0), ...metal })
      part(0, 0.897, 0.152, 0.134, { ...at(0, -0.239), ...ivory })
      part(0, 0.634, 0.154, 0.147, { ...at(0, 0.227), ...lattice })
      part(0.489, 0.57, 0.619, 0.066, { ...at(0, 0), ...amber })
      part(0.404, 0.549, 0.082, 0.579, { ...at(0, 0), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.753, 0.793, 0.171, 0.212, { ...at(0.237 * n, 0), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.612, 0.659, 0.171, 0.177, { ...at(0, 0.223 * n), ...blue, round: true })
      if (!simple) part(0, 0.612, 0.165, 0.177, { ...at(0, 0), ...clear })
      return
    }

    case '002304.SZ': {
      part(0, 1, 0.194, 0.494, { ...at(-0.19, -0.081), ...glass, yaw: 0.26 })
      part(0, 0.688, 0.193, 0.367, { ...at(0.203, -0.145), ...glass, yaw: 0.26 })
      for (const k of [-1, 0, 1])
        part(0, 0.638 - 0.079 * k, 0.246, 0.252, {
          ...at(0.128 * k, 0.116 * k + 0.088),
          ...sand,
          round: true,
          profile: taper(0.733),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.619 - 0.079 * k, 0.713 - 0.079 * k, 0.14, 0.138, {
            ...at(0.128 * k, 0.116 * k + 0.088),
            ...blue,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.207 - 0.079 * k, 0.285 - 0.079 * k, 0.276, 0.273, {
            ...at(0.128 * k, 0.116 * k + 0.088),
            ...amber,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.074, 0.494, 0.134, 0.229, { ...at(0.255 * n, -0.051), ...ivory })
      return
    }

    case '600027.SH': {
      part(0, 0.617, 0.391, 0.402, {
        ...at(-0.118, -0.108),
        ...sand,
        round: true,
        profile: taper(0.553),
      })
      part(0.616, 1, 0.353, 0.363, {
        ...at(-0.118, -0.108),
        ...metal,
        round: true,
        ring: true,
        profile: flare(0.613),
      })
      part(0, 0.541, 0.332, 0.433, { ...at(0.174, 0.042), ...lattice, cap: s.vent })
      part(0.27, 0.336, 0.619, 0.064, { ...at(0.038, 0.228), ...red })
      part(0.218, 0.274, 0.549, 0.062, { ...at(0.073, 0.307), ...blue })
      part(0.186, 0.298, 0.062, 0.501, { ...at(0.3, 0.094), ...blue })
      if (!simple) part(0.203, 0.332, 0.057, 0.311, { ...at(-0.213, 0.121), ...red })
      if (!simple)
        for (const n of signs)
          part(0, 0.328, 0.04, 0.165, { ...at(0.26 * n + 0.033, 0.253), ...metal })
      if (!simple) part(0, 0.824, 0.102, 0.106, { ...at(0.17, -0.147), ...sand, round: true })
      return
    }

    case '002080.SZ': {
      part(0, 0.549, 0.561, 0.226, { ...at(-0.122, -0.176), ...glass, cap: s.vent })
      part(0, 1, 0.195, 0.092, {
        ...at(0.218, -0.071),
        ...ivory,
        yaw: -0.374,
        profile: taper(0.189, 0.704),
      })
      part(0.137, 0.221, 0.72, 0.107, { ...at(-0.04, 0.115), ...metal, yaw: 0.115 })
      for (const n of signs) part(0, 0.151, 0.093, 0.183, { ...at(n * 0.244, 0.124), ...blue })
      if (!simple) part(0.127, 0.232, 0.603, 0.109, { ...at(0.083, 0.224), ...ivory, yaw: -0.315 })
      if (!simple)
        for (const n of signs) part(0, 0.164, 0.091, 0.296, { ...at(n * 0.173, 0.173), ...stone })
      if (!simple) part(0.114, 0.282, 0.326, 0.094, { ...at(0.086, -0.031), ...amber })
      return
    }

    case '688002.SH': {
      part(0, 0.543, 0.599, 0.524, { ...at(0, -0.034), ...stone })
      part(0.514, 0.847, 0.373, 0.376, { ...at(-0.053, -0.081), ...metal, round: true })
      part(0.817, 1, 0.473, 0.478, { ...at(-0.053, -0.081), ...blue, round: true })
      part(0.986, 1, 0.386, 0.388, { ...at(-0.053, -0.081), ...pool, round: true, ring: true })
      part(0.521, 0.637, 0.479, 0.144, { ...at(0.033, 0.214), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          for (const i of [-1, 0, 1])
            part(0.628, 0.681, 0.096, 0.047, {
              ...at(0.126 * k, 0.22 + 0.056 * i),
              ...(k === 0 ? red : i === -1 ? amber : blue),
            })
      if (!simple) part(0.493, 0.651, 0.212, 0.307, { ...at(0.17, -0.157), ...ivory })
      return
    }

    case '600118.SH': {
      part(0, 0.549, 0.489, 0.506, { ...at(0, -0.032), ...lattice, cap: s.solar })
      part(0.525, 0.683, 0.274, 0.241, { ...at(0, 0.04), ...metal, round: true })
      part(0.649, 1, 0.298, 0.291, { ...at(0, 0.047), ...sand })
      for (const n of signs) part(0.739, 0.812, 0.322, 0.28, { ...at(n * 0.257, 0.046), ...blue })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.803, 0.849, 0.271, 0.028, { ...at(n * 0.28, 0.044 + k * 0.104), ...pool })
      if (!simple) part(0.74, 0.869, 0.107, 0.117, { ...at(0.017, 0.221), ...ivory, round: true })
      if (!simple) part(0, 0.743, 0.168, 0.129, { ...at(0.171, -0.161), ...stone })
      return
    }

    case '000596.SZ': {
      part(0, 0.765, 0.499, 0.272, { ...at(0, -0.182), ...sand })
      part(0.724, 1, 0.723, 0.404, { ...at(0, -0.186), ...stone, profile: taper(0.634, 0.611) })
      part(0.537, 0.715, 0.668, 0.319, { ...at(0, 0.125), ...stone, profile: taper(0.754, 0.514) })
      for (const n of signs) part(0, 0.581, 0.19, 0.18, { ...at(n * 0.168, 0.126), ...sand })
      part(0.328, 0.497, 0.462, 0.351, { ...at(0, -0.01), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.543, 0.032, 0.038, {
              ...at(n * 0.216 + 0.048 * k, 0.21),
              ...red,
              round: true,
            })
      if (!simple) part(0.512, 0.563, 0.713, 0.369, { ...at(0, 0.125), ...amber })
      if (!simple) part(0.683, 0.745, 0.739, 0.435, { ...at(0, -0.18), ...amber })
      return
    }

    case '600196.SH': {
      part(0, 1, 0.631, 0.205, { ...at(0, -0.194), ...lattice, cap: s.clinic })
      part(0, 0.462, 0.644, 0.127, { ...at(0, 0.232), ...ivory })
      part(0, 0.241, 0.421, 0.431, { ...at(0, 0.021), ...glass, round: true })
      part(0.237, 0.49, 0.423, 0.432, { ...at(0, 0.021), ...ivory, round: true, ring: true })
      part(0.285, 0.394, 0.084, 0.472, { ...at(0.284, 0.061), ...clear })
      if (!simple) part(0, 0.544, 0.104, 0.324, { ...at(-0.219, 0.039), ...pool })
      if (!simple) part(0.245, 0.336, 0.311, 0.316, { ...at(0.011, 0.017), ...pool, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.453, 0.816, 0.071, 0.119, { ...at(0.169 * k, -0.056), ...ivory })
      return
    }

    case '601360.SH': {
      part(0, 1, 0.301, 0.294, { ...at(0.03, -0.048), ...ivory, profile: taper(0.781) })
      part(0, 0.544, 0.702, 0.692, { ...at(0, 0), ...glass, round: true, ring: true })
      part(0.54, 0.594, 0.697, 0.689, { ...at(0, 0), ...metal, round: true, ring: true })
      part(0.028, 0.451, 0.107, 0.419, { ...at(0.186, 0.176), ...clear, yaw: 0.613 })
      if (!simple)
        part(0.585, 0.671, 0.665, 0.672, { ...at(0.001, 0.003), ...blue, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.411, 0.125, 0.157, { ...at(0.067 + n * 0.171, -0.127), ...stone })
      if (!simple) part(0, 0.257, 0.129, 0.139, { ...at(-0.213, 0.23), ...glass })
      return
    }

    case '002202.SZ': {
      part(0, 0.589, 0.513, 0.223, { ...at(-0.127, -0.172), ...glass, cap: s.solar })
      part(0, 0.361, 0.483, 0.213, { ...at(-0.116, 0.028), ...lattice, cap: s.solar })
      part(0, 0.198, 0.616, 0.19, { ...at(0.005, 0.222), ...stone, cap: s.solar })
      part(0, 0.977, 0.086, 0.091, {
        ...at(0.212, -0.109),
        ...ivory,
        round: true,
        profile: taper(0.577),
      })
      part(0.867, 1, 0.138, 0.119, { ...at(0.228, -0.101), ...clear })
      part(0.884, 0.925, 0.568, 0.066, { ...at(0.203, -0.108), ...ivory, yaw: -0.421 })
      if (!simple) part(0.889, 0.926, 0.059, 0.618, { ...at(0.211, -0.123), ...ivory, yaw: 0.248 })
      if (!simple) part(0.847, 0.968, 0.147, 0.171, { ...at(0.235, -0.108), ...amber, round: true })
      return
    }

    case '600801.SH': {
      part(0, 0.641, 0.344, 0.405, { ...at(-0.189, -0.109), ...sand })
      part(0, 1, 0.129, 0.141, { ...at(0.124, -0.19), ...sand, round: true, profile: taper(0.646) })
      for (const k of [-1, 0, 1])
        part(0, 0.357, 0.093, 0.154, { ...at(0.241 * k, 0.184), ...lattice })
      part(0.313, 0.487, 0.753, 0.124, { ...at(0.002, 0.177), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.301, 0.508, 0.064, 0.138, { ...at(0.241 * k, 0.177), ...amber })
      if (!simple)
        for (const n of signs) part(0, 0.843, 0.069, 0.082, { ...at(n * 0.126, -0.145), ...ivory })
      if (!simple) part(0.379, 0.418, 0.186, 0.359, { ...at(0.003, 0.008), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
