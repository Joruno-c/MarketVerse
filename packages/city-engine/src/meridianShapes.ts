import type { MeridianStudiesPlan } from './meridianSites'
import type { SiteParts } from './siteParts'
export function meridianShape(plan: MeridianStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    rail,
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
    case '002466.SZ': {
      part(0, 0.426, 0.613, 0.349, { ...at(-0.083, -0.156), ...metal })
      for (const k of [-1, 0, 1])
        part(0, 0.645 + 0.248 * k, 0.202, 0.223, { ...at(0.225 * k, 0.147), ...ivory })
      part(0.883, 1, 0.224, 0.247, { ...at(0.225, 0.147), ...metal, profile: taper(0.712) })
      if (!simple)
        for (let k = -1; k <= 0; k++)
          part(0.636 + 0.248 * k, 0.73 + 0.248 * k, 0.219, 0.24, {
            ...at(0.225 * k, 0.147),
            ...metal,
            profile: taper(0.689),
          })
      if (!simple) part(0.398, 0.576, 0.217, 0.216, { ...at(-0.162, -0.185), ...glass })
      if (!simple) part(0.412, 0.449, 0.229, 0.241, { ...at(0.116, -0.157), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.593 + 0.248 * k, 0.066, 0.074, { ...at(0.225 * k, 0.028), ...amber })
      return
    }

    case '688469.SH': {
      part(0, 1, 0.659, 0.36, { ...at(0, -0.144), ...stone, cap: s.vent })
      part(0, 0.868, 0.217, 0.162, { ...at(-0.185, 0.062), ...lattice })
      part(0.302, 0.405, 0.536, 0.536, { ...at(0.056, 0.122), ...metal, round: true })
      part(0.386, 0.451, 0.491, 0.491, { ...at(0.056, 0.122), ...blue, round: true })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.438, 0.476, 0.048, 0.048, {
            ...at(0.056 + Math.cos(0.7854 * i) * 0.226, 0.122 + Math.sin(0.7854 * i) * 0.226),
            ...amber,
            round: true,
          })
      if (!simple) part(0, 0.311, 0.236, 0.239, { ...at(0.056, 0.122), ...metal, round: true })
      return
    }

    case '300628.SZ': {
      part(0, 0.821, 0.553, 0.177, { ...at(0.091, -0.264), ...lattice })
      part(0, 1, 0.681, 0.189, { ...at(0, 0), ...clear })
      part(0, 0.642, 0.577, 0.17, { ...at(-0.075, 0.245), ...glass })
      if (!simple)
        for (let i = 1; i <= 9; i++)
          part(0.097 * i, 0.097 * i + 0.017, 0.708, 0.201, { ...at(0, 0), ...metal })
      if (!simple) part(0, 0.326, 0.226, 0.247, { ...at(0.142, -0.133), ...planted })
      if (!simple) part(0, 0.146, 0.287, 0.199, { ...at(-0.154, 0.131), ...ivory })
      if (!simple) part(0.088, 0.574, 0.271, 0.051, { ...at(-0.101, 0.347), ...clear })
      return
    }

    case '000039.SZ': {
      part(0, 0.328, 0.589, 0.273, { ...at(-0.105, -0.172), ...{ ...blue, skin: s.cooler } })
      part(0, 0.349, 0.64, 0.251, { ...at(0.078, 0.129), ...{ ...metal, skin: s.truss } })
      part(0.314, 0.649, 0.579, 0.259, { ...at(0.087, -0.177), ...{ ...metal, skin: s.truss } })
      part(0.337, 0.683, 0.626, 0.25, { ...at(-0.073, 0.14), ...{ ...blue, skin: s.cooler } })
      part(0.673, 1, 0.603, 0.256, { ...at(0.016, 0.132), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.806 + 0.064 * n, 0.901 + 0.064 * n, 0.051, 0.181, {
            ...at(0.327, 0.132),
            ...lattice,
          })
      if (!simple)
        for (const n of signs)
          part(0.469 + 0.067 * n, 0.567 + 0.067 * n, 0.042, 0.201, {
            ...at(-0.393, 0.14),
            ...metal,
          })
      if (!simple)
        for (const n of signs)
          part(0.132 + 0.071 * n, 0.228 + 0.071 * n, 0.025, 0.173, {
            ...at(0.393, 0.132),
            ...stone,
          })
      if (!simple) part(0.644, 0.753, 0.467, 0.195, { ...at(0.109, -0.183), ...metal })
      return
    }

    case '001309.SZ': {
      part(0, 0.587, 0.461, 0.569, { ...at(-0.039, -0.068), ...glass })
      for (const k of [-1, 0, 1])
        part(0.693 + 0.114 * k, 0.815 + 0.114 * k, 0.575, 0.578, {
          ...at(-0.011, 0.021),
          ...lattice,
        })
      part(0.918, 1, 0.407, 0.443, { ...at(-0.014, 0.021), ...stone, profile: taper(0.951) })
      if (!simple)
        for (const k of [-1, 0, 1])
          for (const n of signs)
            part(0.735 + 0.114 * k, 0.783 + 0.114 * k, 0.079, 0.036, {
              ...at(0.072 + 0.129 * n, 0.318),
              ...amber,
            })
      if (!simple)
        part(0, 0.594, 0.123, 0.284, { panel: 'sideFin', ...at(-0.291, -0.053), ...metal })
      if (!simple) part(0, 0.621, 0.131, 0.183, { ...at(0.23, -0.169), ...blue })
      return
    }

    case '688019.SH': {
      part(0, 1, 0.298, 0.305, {
        ...at(-0.169, -0.086),
        ...ivory,
        round: true,
        profile: taper(0.86),
      })
      part(0, 0.728, 0.247, 0.254, {
        ...at(0.167, 0.021),
        ...ivory,
        round: true,
        profile: taper(0.81),
      })
      part(0, 0.866, 0.079, 0.14, { ...at(0.009, 0.115), ...blue, round: true })
      part(0, 0.464, 0.596, 0.227, { ...at(0, -0.194), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.498 + 0.14 * k, 0.527 + 0.14 * k, 0.114, 0.051, { ...at(0.001, 0.18), ...metal })
      if (!simple)
        part(0.964, 0.996, 0.235, 0.241, { ...at(-0.167, -0.086), ...amber, round: true })
      if (!simple) part(0.716, 0.779, 0.106, 0.107, { ...at(0.167, 0.021), ...metal, round: true })
      if (!simple) part(0, 0.173, 0.584, 0.608, { ...at(-0.047, 0.01), ...stone })
      return
    }

    case '601901.SH': {
      part(0, 1, 0.267, 0.491, {
        ...at(-0.18, 0.058),
        ...glass,
        yaw: 0.119,
        profile: taper(0.644, 0.943),
      })
      part(0, 0.879, 0.291, 0.482, {
        ...at(0.132, -0.093),
        ...lattice,
        yaw: 0.119,
        profile: taper(0.711, 0.914),
      })
      part(0, 0.184, 0.736, 0.148, { ...at(0, 0.244), ...clear })
      if (!simple) part(0.154, 0.203, 0.469, 0.251, { ...at(0.111, 0.194), ...planted })
      if (!simple) part(0, 0.022, 0.099, 0.642, { ...at(0.351, -0.085), ...pool, exposedTop: true })
      if (!simple) part(0.191, 0.857, 0.042, 0.413, { ...at(-0.192, 0.098), ...metal, yaw: 0.119 })
      if (!simple) part(0.142, 0.74, 0.027, 0.492, { ...at(0.112, -0.078), ...ivory, yaw: 0.119 })
      return
    }

    case '688017.SH': {
      part(0, 0.846, 0.683, 0.667, { ...at(0, -0.037), ...lattice, round: true, ring: true })
      part(0.813, 1, 0.744, 0.727, { ...at(0, -0.037), ...metal, round: true, ring: true })
      part(0, 0.684, 0.464, 0.443, { ...at(0.041, -0.013), ...stone, round: true, ring: true })
      part(0, 0.717, 0.243, 0.171, { ...at(0.028, -0.008), ...amber, round: true, yaw: 0.439 })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.986, 1, 0.043, 0.043, {
            ...at(Math.cos(i * 0.7854) * 0.326, Math.sin(i * 0.7854) * 0.315 - 0.037),
            ...ivory,
            round: true,
          })
      if (!simple) part(0, 0.294, 0.195, 0.173, { ...at(0.009, 0.314), ...clear })
      return
    }

    case '688009.SH': {
      for (const n of signs) part(0, 0.345, 0.109, 0.639, { ...at(n * 0.258, 0.003), ...ivory })
      part(0.328, 0.443, 0.666, 0.796, { ...at(0, 0.014), ...lattice })
      part(0.402, 1, 0.208, 0.264, { ...at(-0.176, -0.077), ...glass })
      part(0.416, 0.784, 0.078, 0.087, { ...at(0.205, -0.171), ...stone })
      if (!simple)
        for (const n of signs) part(0, 0.024, 0.022, 0.824, { ...at(n * 0.093, 0.001), ...rail })
      if (!simple) part(0.668, 0.896, 0.102, 0.089, { ...at(-0.169, 0.04), ...stone })
      if (!simple) part(0.78, 0.839, 0.081, 0.049, { ...at(-0.169, 0.078), ...red })
      if (!simple) part(0.568, 0.696, 0.083, 0.039, { ...at(0.205, -0.14), ...planted })
      if (!simple) part(0.418, 0.623, 0.091, 0.308, { ...at(0.208, 0.152), ...metal })
      return
    }

    case '600438.SH': {
      part(0, 1, 0.634, 0.199, { ...at(0, -0.217), ...{ ...stone, skin: s.rack }, cap: s.solar })
      part(0, 0.718, 0.691, 0.208, { ...at(0, 0.009), ...{ ...stone, skin: s.rack }, cap: s.solar })
      part(0, 0.423, 0.75, 0.208, { ...at(0, 0.235), ...{ ...blue, skin: s.cooler }, cap: s.solar })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.496 - 0.236 * k, 0.51, 0.067, {
            ...at(0.082 * k, -0.101 + 0.228 * k),
            ...metal,
          })
      if (!simple) part(0.042, 0.231, 0.581, 0.048, { ...at(0.031, 0.345), ...glass })
      return
    }

    case '688331.SH': {
      part(0, 0.608, 0.299, 0.31, { ...at(-0.012, -0.012), ...blue })
      part(0.467, 1, 0.242, 0.363, {
        ...at(-0.159, -0.029),
        ...ivory,
        yaw: -0.402,
        profile: flare(0.614, 0.839),
      })
      part(0.472, 0.947, 0.244, 0.351, {
        ...at(0.161, 0.051),
        ...ivory,
        yaw: -0.402,
        profile: flare(0.651, 0.879),
      })
      part(0.441, 0.577, 0.497, 0.217, { ...at(0, 0.018), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.777, 0.933, 0.158, 0.448, { ...at(n * 0.171, 0.014), ...glass, yaw: -0.398 })
      if (!simple) part(0.211, 0.654, 0.098, 0.084, { ...at(-0.064, 0.158), ...amber })
      if (!simple) part(0, 0.291, 0.496, 0.218, { ...at(-0.049, -0.177), ...lattice })
      return
    }

    case '002595.SZ': {
      part(0, 1, 0.616, 0.271, { ...at(-0.063, -0.187), ...stone, cap: s.vent })
      part(0, 0.337, 0.462, 0.462, { ...at(0.057, 0.148), ...metal, round: true, ring: true })
      part(0.381, 0.702, 0.462, 0.462, { ...at(0.057, 0.148), ...lattice, round: true, ring: true })
      part(0.302, 0.601, 0.351, 0.093, { ...at(0.06, -0.044), ...amber })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.118, 0.63, 0.06, 0.094, {
            ...at(0.057 + 0.227 * Math.cos(i * 0.7854), 0.148 + 0.227 * Math.sin(i * 0.7854)),
            ...metal,
            yaw: 0.7854 * i,
          })
      if (!simple)
        part(0.681, 0.767, 0.387, 0.387, { ...at(0.057, 0.148), ...stone, round: true, ring: true })
      return
    }

    case '000768.SZ': {
      part(0, 0.608, 0.149, 0.713, { ...at(0, -0.014), ...ivory, round: true })
      for (const n of signs)
        part(0.482, 0.571, 0.384, 0.167, { ...at(n * 0.191, 0.027), ...ivory, yaw: -0.335 * n })
      part(0.569, 1, 0.085, 0.192, { ...at(0, -0.248), ...lattice, profile: taper(0.473, 0.554) })
      part(0.587, 0.665, 0.096, 0.134, { ...at(0, 0.221), ...glass, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.546, 0.039, 0.039, { ...at(n * 0.176, 0.072), ...metal, round: true })
      if (!simple)
        for (const n of signs) part(0.56, 0.619, 0.067, 0.107, { ...at(n * 0.329, -0.016), ...red })
      if (!simple) part(0.633, 0.702, 0.306, 0.121, { ...at(0, -0.297), ...ivory })
      if (!simple) part(0, 0.109, 0.456, 0.417, { ...at(0, -0.075), ...glass })
      return
    }

    case '600885.SH': {
      part(0, 0.845, 0.353, 0.357, { ...at(-0.132, -0.058), ...amber, round: true })
      part(0, 1, 0.131, 0.162, { ...at(0.221, -0.172), ...lattice })
      part(0, 0.742, 0.122, 0.129, { ...at(0.218, 0.123), ...metal })
      part(0.881, 0.946, 0.116, 0.301, { ...at(0.214, -0.047), ...ivory })
      part(0.686, 0.757, 0.321, 0.085, { ...at(0.124, 0.089), ...stone })
      part(0, 0.187, 0.676, 0.561, { ...at(0, -0.034), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.462 + 0.161 * k, 0.503 + 0.161 * k, 0.372, 0.37, {
            ...at(-0.132, -0.058),
            ...metal,
            round: true,
          })
      if (!simple) part(0.821, 0.908, 0.069, 0.083, { ...at(0.216, 0.08), ...amber, round: true })
      if (!simple) part(0.741, 0.784, 0.076, 0.083, { ...at(0.216, 0.08), ...amber, round: true })
      return
    }

    case '600549.SH': {
      part(0, 1, 0.264, 0.264, { ...at(-0.102, -0.126), ...metal, round: true })
      part(0, 0.891, 0.246, 0.246, { ...at(0.122, -0.046), ...stone, round: true })
      part(0, 0.794, 0.195, 0.195, { ...at(-0.162, 0.132), ...metal, round: true })
      part(0, 0.627, 0.224, 0.224, { ...at(0.058, 0.173), ...metal, round: true })
      part(0.328, 0.435, 0.647, 0.647, { ...at(-0.009, 0.01), ...stone, round: true, ring: true })
      if (!simple) part(0, 0.568, 0.157, 0.157, { ...at(0.24, 0.068), ...glass, round: true })
      if (!simple) part(0, 0.91, 0.173, 0.173, { ...at(-0.083, 0.052), ...ivory, round: true })
      if (!simple) part(0, 0.648, 0.189, 0.189, { ...at(-0.213, -0.024), ...stone, round: true })
      if (!simple) part(0, 0.106, 0.641, 0.517, { ...at(-0.016, 0.034), ...metal })
      return
    }

    case '601179.SH': {
      for (const n of signs)
        part(0, 0.958, 0.112, 0.113, { ...at(n * 0.217, 0), ...lattice, round: true })
      part(0.886, 1, 0.623, 0.104, { ...at(0, 0), ...amber })
      part(0, 0.191, 0.71, 0.451, { ...at(0, -0.038), ...metal })
      if (!simple)
        for (const n of signs)
          for (let i = 0; i < 5; i++)
            part(0.241 + 0.138 * i, 0.307 + 0.138 * i, 0.235, 0.233, {
              ...at(n * 0.217, 0.002),
              ...ivory,
              round: true,
              profile: taper(0.55),
            })
      if (!simple) part(0.131, 0.51, 0.333, 0.176, { ...at(0.13, -0.231), ...stone })
      if (!simple) part(0.101, 0.284, 0.193, 0.151, { ...at(-0.146, 0.143), ...blue })
      return
    }

    case '000157.SZ': {
      part(0, 0.206, 0.703, 0.311, { ...at(0, 0.006), ...planted })
      part(0.176, 0.478, 0.185, 0.239, { ...at(-0.23, 0.038), ...lattice })
      part(0.167, 0.927, 0.182, 0.158, {
        ...at(0.154, 0.016),
        ...metal,
        profile: taper(0.427, 0.454),
      })
      part(0.898, 1, 0.196, 0.113, { ...at(0.104, 0.009), ...planted })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.163, 0.145, 0.088, { ...at(k * 0.234, 0.163 * n), ...stone, round: true })
      if (!simple) part(0.304, 0.448, 0.13, 0.17, { ...at(-0.179, 0.092), ...clear })
      if (!simple) part(0.663, 0.945, 0.021, 0.021, { ...at(0.064, 0.014), ...stone })
      if (!simple) part(0.617, 0.682, 0.044, 0.061, { ...at(0.064, 0.02), ...amber })
      if (!simple) part(0.124, 0.218, 0.223, 0.267, { ...at(0.251, 0.028), ...planted })
      return
    }

    case '301269.SZ': {
      part(0, 1, 0.614, 0.473, { ...at(0, -0.065), ...glass, cap: s.chip })
      part(0, 0.686, 0.049, 0.064, { ...at(0.188, 0.184), ...amber })
      part(0, 0.486, 0.048, 0.119, { ...at(-0.258, 0.221), ...blue })
      part(0.48, 0.542, 0.18, 0.136, { ...at(-0.196, 0.198), ...amber })
      if (!simple) part(0.51, 0.817, 0.038, 0.057, { ...at(-0.122, 0.19), ...amber })
      if (!simple) part(0.768, 0.863, 0.126, 0.143, { ...at(-0.112, 0.199), ...ivory, round: true })
      if (!simple) part(0.648, 0.753, 0.137, 0.143, { ...at(0.19, 0.189), ...metal, round: true })
      if (!simple) part(0, 0.209, 0.247, 0.52, { ...at(0.243, 0.102), ...stone })
      return
    }

    case '002008.SZ': {
      part(0, 0.245, 0.32, 0.463, { ...at(-0.174, 0.016), ...metal })
      part(0, 0.245, 0.324, 0.463, { ...at(0.176, 0.016), ...stone })
      part(0, 1, 0.259, 0.223, { ...at(0, -0.206), ...{ ...metal, skin: s.truss } })
      part(0.794, 0.905, 0.25, 0.419, { ...at(0, -0.043), ...clear })
      part(0.599, 0.835, 0.142, 0.141, {
        ...at(0, 0.122),
        ...metal,
        round: true,
        profile: flare(0.421),
      })
      part(0.194, 0.607, 0.027, 0.027, { ...at(0, 0.122), ...red })
      if (!simple) part(0.207, 0.239, 0.185, 0.046, { ...at(0, 0.122), ...red })
      if (!simple) part(0, 0.114, 0.712, 0.337, { ...at(0, -0.179), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.209, 0.269, 0.197, 0.05, { ...at(0.183 * n, 0.18), ...lattice })
      return
    }

    case '601598.SH': {
      for (const n of signs)
        part(0, 0.929 + 0.071 * n, 0.182, 0.724, { ...at(0.217 * n, -0.012), ...lattice })
      part(0, 0.664, 0.366, 0.154, { ...at(0, -0.273), ...glass })
      part(0, 0.222, 0.179, 0.701, { ...at(0, 0.016), ...amber })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.409, 0.642, 0.227, 0.124, { ...at(0.205 * n, 0.202 * k), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.201, 0.313, 0.106, 0.072, { ...at(0, 0.094 + 0.118 * k), ...ivory })
      if (!simple) part(0.586, 0.71, 0.584, 0.09, { ...at(0, -0.137), ...metal })
      return
    }

    case '301217.SZ': {
      part(0, 0.797, 0.246, 0.246, { ...at(-0.235, 0.056), ...amber, round: true })
      part(0, 1, 0.253, 0.253, { ...at(0.23, -0.039), ...amber, round: true })
      part(0.124, 0.747, 0.165, 0.058, { ...at(-0.122, 0.026), ...amber, yaw: -0.191 })
      part(0.124, 0.747, 0.15, 0.053, { ...at(0.008, 0.01), ...sand, yaw: 0.418 })
      part(0.124, 0.747, 0.151, 0.043, { ...at(0.131, -0.013), ...amber, yaw: -0.209 })
      if (!simple)
        part(0.747, 0.845, 0.193, 0.193, {
          ...at(-0.235, 0.056),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.938, 1, 0.182, 0.182, { ...at(0.23, -0.039), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.19, 0.78, 0.354, { ...at(0.018, 0.026), ...stone })
      return
    }

    case '603129.SH': {
      part(0, 0.321, 0.266, 0.262, { ...at(-0.215, 0.061), ...stone, round: true, ring: true })
      part(0, 0.368, 0.278, 0.282, { ...at(0.246, -0.084), ...metal, round: true, ring: true })
      part(0.273, 0.736, 0.343, 0.299, {
        ...at(-0.104, 0.012),
        ...blue,
        round: true,
        yaw: 0.25,
        profile: taper(0.617),
      })
      part(0.307, 0.586, 0.402, 0.194, { ...at(0.119, -0.034), ...stone, yaw: 0.26 })
      part(0.534, 1, 0.173, 0.193, { ...at(0.229, -0.089), ...lattice, profile: taper(0.681) })
      if (!simple) part(0.796, 0.891, 0.224, 0.206, { ...at(0.229, -0.095), ...red })
      if (!simple) part(0.687, 0.776, 0.249, 0.168, { ...at(-0.105, 0.026), ...clear })
      if (!simple) part(0.234, 0.646, 0.057, 0.083, { ...at(-0.24, -0.013), ...metal })
      if (!simple) part(0.601, 0.67, 0.114, 0.291, { ...at(-0.259, -0.014), ...metal })
      return
    }

    case '002821.SZ': {
      for (const n of signs)
        part(0, 0.659, 0.27, 0.271, {
          ...at(-0.105 + 0.171 * n, 0.12),
          ...ivory,
          round: true,
          profile: taper(0.354),
        })
      part(0, 0.789, 0.207, 0.378, { ...at(0.226, -0.079), ...lattice })
      for (const n of signs)
        part(0.518, 1, 0.066, 0.071, { ...at(-0.105 + 0.171 * n, 0.119), ...metal, round: true })
      part(0.899, 0.976, 0.402, 0.076, { ...at(-0.103, 0.118), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.353, 0.421, 0.209, 0.209, {
            ...at(-0.105 + 0.171 * n, 0.116),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple) part(0.68, 0.764, 0.321, 0.086, { ...at(0.094, -0.184), ...sand })
      if (!simple) part(0.139, 0.754, 0.137, 0.173, { ...at(-0.042, -0.156), ...blue })
      if (!simple) part(0.352, 0.413, 0.23, 0.079, { ...at(0.127, 0.1), ...stone })
      return
    }

    case '601618.SH': {
      part(0, 0.893, 0.754, 0.612, {
        ...at(0, -0.012),
        ...{ ...metal, skin: s.truss },
        round: true,
        ring: true,
        profile: flare(0.798, 0.768),
      })
      part(0.861, 1, 0.801, 0.656, { ...at(0, -0.012), ...lattice, round: true, ring: true })
      part(0, 0.079, 0.573, 0.442, { ...at(0, -0.012), ...planted, round: true })
      if (!simple)
        for (let i = 0; i < 12; i++)
          part(0.164, 0.964, 0.188, 0.043, {
            ...at(
              0.338 * Math.cos((Math.PI * i) / 6),
              -0.012 + 0.267 * Math.sin((Math.PI * i) / 6),
            ),
            ...{ ...metal, skin: s.truss },
            yaw: 1.237 - (Math.PI * i) / 6,
          })
      return
    }

    case '002436.SZ': {
      for (const k of [-1, 0, 1])
        part(0.386 + 0.282 * k, 0.463 + 0.282 * k, 0.541, 0.522, { ...at(0, -0.027), ...planted })
      part(0, 0.815, 0.303, 0.351, { ...at(0, -0.027), ...lattice })
      part(0.709, 1, 0.221, 0.227, { ...at(0.034, -0.016), ...stone, cap: s.chip })
      if (!simple)
        for (const n of signs)
          for (let i = 0; i < 5; i++)
            part(0, 0.769, 0.046, 0.047, {
              ...at(0.105 * i - 0.21, 0.228 * n),
              ...amber,
              round: true,
            })
      if (!simple) part(0.718, 0.886, 0.048, 0.239, { ...at(0.191, 0.119), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
