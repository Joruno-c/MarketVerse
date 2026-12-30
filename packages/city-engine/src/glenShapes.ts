import type { GlenStudiesPlan } from './glenSites'
import type { SiteParts } from './siteParts'
export function glenShape(plan: GlenStudiesPlan, model: SiteParts) {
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
    case '0968.HK': {
      part(0, 1, 0.181, 0.21, { ...at(-0.188, -0.114), ...{ ...stone, skin: s.rack } })
      part(0, 0.608, 0.303, 0.221, { ...at(0.097, -0.119), ...stone })
      part(0.131, 0.204, 0.201, 0.416, { ...at(0.037, 0.071), ...blue })
      part(0, 0.383, 0.055, 0.249, { ...at(-0.13, 0.148), ...glass, yaw: 0.201 })
      part(0, 0.47, 0.043, 0.221, { ...at(-0.211, 0.102), ...clear, yaw: 0.201 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.166, 0.257, 0.063, { ...at(0.036, 0.099 + 0.104 * k), ...metal })
      if (!simple)
        part(0, 0.529, 0.084, 0.219, { ...at(-0.181, 0.028), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.716, 0.783, 0.205, 0.255, { ...at(-0.189, -0.121), ...amber })
      if (!simple)
        part(0.591, 0.682, 0.264, 0.18, { ...at(0.069, -0.119), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '2579.HK': {
      part(0, 1, 0.243, 0.201, { ...at(-0.164, -0.173), ...{ ...stone, skin: s.rack } })
      part(0, 0.767, 0.228, 0.205, { ...at(0.139, -0.134), ...clear })
      for (const k of [-1, 0, 1])
        part(0, 0.586, 0.132, 0.142, { ...at(0.176 * k, 0.121), ...metal, round: true })
      part(0.288, 0.341, 0.551, 0.123, { ...at(0, 0.136), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.544, 0.652, 0.137, 0.15, {
            ...at(0.178 * k, 0.114),
            ...stone,
            round: true,
            profile: taper(0.667),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.621, 0.721, 0.061, 0.066, { ...at(0.18 * k, 0.118), ...ivory, round: true })
      if (!simple) part(0.733, 0.794, 0.292, 0.246, { ...at(-0.14, -0.163), ...blue })
      if (!simple) part(0.48, 0.534, 0.067, 0.283, { ...at(0.131, 0.044), ...pool })
      return
    }

    case '0325.HK': {
      part(0, 0.334, 0.187, 0.249, { ...at(-0.153, -0.043), ...sand })
      part(0, 0.334, 0.182, 0.248, { ...at(0.167, -0.043), ...blue })
      part(0.301, 0.487, 0.554, 0.243, { ...at(0, -0.034), ...red })
      part(0.482, 0.696, 0.202, 0.42, { ...at(-0.066, -0.021), ...ivory })
      part(0.69, 0.908, 0.378, 0.216, { ...at(0.029, -0.027), ...amber })
      part(0.897, 1, 0.104, 0.107, { ...at(0.026, -0.05), ...blue, round: true })
      if (!simple)
        for (const n of signs)
          part(0.892, 0.984, 0.087, 0.089, {
            ...at(0.024 + 0.119 * n, 0.028),
            ...amber,
            round: true,
          })
      if (!simple)
        part(0.887, 0.957, 0.083, 0.092, { ...at(-0.106, -0.091), ...metal, round: true })
      if (!simple) part(0, 0.121, 0.232, 0.149, { ...at(0.149, 0.161), ...metal })
      if (!simple) part(0.694, 0.796, 0.291, 0.131, { ...at(0.011, -0.158), ...lattice })
      return
    }

    case '0107.HK': {
      part(0, 1, 0.173, 0.185, { ...at(-0.206, -0.103), ...glass })
      part(0, 0.069, 0.477, 0.497, { ...at(0.091, 0.041), ...stone })
      for (const n of signs)
        part(0.334, 0.409, 0.283, 0.269, {
          ...at(0.064 + 0.129 * n, 0.018),
          ...metal,
          yaw: -0.258 * n,
        })
      for (const n of signs)
        part(0, 0.387, 0.049, 0.073, {
          ...at(0.067 + 0.207 * n, 0.032),
          ...{ ...metal, skin: s.truss },
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.196, 0.072, 0.101, { ...at(0.069 + 0.13 * k, 0.094), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.182, 0.223, 0.089, 0.133, { ...at(0.076 + 0.131 * k, 0.091), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.067, 0.08, 0.016, 0.227, { ...at(0.072 + 0.068 * n, 0.189), ...ivory })
      if (!simple) part(0.694, 0.787, 0.193, 0.241, { ...at(-0.199, -0.118), ...blue })
      return
    }

    case '1066.HK': {
      part(0, 1, 0.074, 0.127, { ...at(-0.164, -0.128), ...metal })
      part(0, 0.64, 0.223, 0.241, { ...at(0.049, -0.131), ...ivory, cap: s.clinic })
      part(0.397, 0.862, 0.145, 0.156, { ...at(-0.126, 0.056), ...clear, round: true })
      part(0.793, 0.852, 0.092, 0.274, { ...at(-0.14, -0.047), ...metal })
      part(0.132, 0.431, 0.054, 0.059, { ...at(-0.121, 0.023), ...blue })
      part(0.141, 0.198, 0.286, 0.086, { ...at(0.012, -0.006), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.651 + 0.091 * k, 0.674 + 0.091 * k, 0.061, 0.032, {
            ...at(-0.118, 0.13),
            ...ivory,
          })
      if (!simple) part(0.741, 0.809, 0.157, 0.17, { ...at(-0.121, 0.06), ...metal, round: true })
      if (!simple) part(0.397, 0.463, 0.113, 0.101, { ...at(-0.125, 0.039), ...ivory })
      if (!simple) part(0, 0.349, 0.149, 0.233, { ...at(0.208, 0.097), ...clear })
      return
    }

    case '2658.HK': {
      part(0, 1, 0.186, 0.273, { ...at(-0.163, -0.076), ...{ ...stone, skin: s.rack } })
      part(0, 0.709, 0.134, 0.141, { ...at(0.139, 0.047), ...metal })
      part(0.389, 0.451, 0.294, 0.291, { ...at(0.139, 0.047), ...blue, round: true })
      part(0.504, 0.577, 0.331, 0.328, { ...at(0.139, 0.047), ...clear, round: true })
      part(0.662, 0.711, 0.383, 0.382, { ...at(0.139, 0.047), ...blue, round: true })
      if (!simple)
        part(0.673, 0.733, 0.398, 0.393, { ...at(0.14, 0.047), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.246, 0.096, 0.239, { ...at(-0.043, 0.014), ...ivory })
      if (!simple)
        part(0.831, 0.896, 0.239, 0.281, { ...at(-0.169, -0.057), ...{ ...glass, skin: 6 } })
      if (!simple) part(0, 0.214, 0.296, 0.189, { ...at(-0.076, 0.156), ...lattice })
      return
    }

    case '0014.HK': {
      part(0, 0.284, 0.582, 0.411, { ...at(0, 0.012), ...glass })
      part(0.269, 0.987, 0.307, 0.262, { ...at(-0.076, -0.089), ...clear })
      part(0.489, 0.578, 0.399, 0.319, { ...at(-0.051, -0.043), ...metal })
      part(0.957, 1, 0.333, 0.273, { ...at(-0.069, -0.084), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.977, 1, 0.049, 0.194, { ...at(-0.063 + 0.093 * k, -0.093), ...sand })
      if (!simple) part(0.156, 0.419, 0.222, 0.347, { ...at(0.132, -0.017), ...glass })
      if (!simple) part(0.229, 0.314, 0.279, 0.247, { ...at(-0.129, 0.128), ...planted })
      if (!simple) part(0, 0.172, 0.327, 0.121, { ...at(0.027, 0.187), ...clear })
      if (!simple) part(0.692, 0.849, 0.139, 0.117, { ...at(0.014, 0.043), ...ivory })
      return
    }

    case '3317.HK': {
      part(0, 0.691, 0.126, 0.308, { ...at(-0.218, -0.016), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.229, 0.252, { ...at(0.136, -0.093), ...glass })
      part(0.373, 0.432, 0.416, 0.081, { ...at(-0.021, -0.064), ...{ ...metal, skin: s.truss } })
      part(0, 0.182, 0.506, 0.129, { ...at(-0.017, 0.081), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.416, 0.491, 0.073, 0.091, { ...at(-0.051 + 0.102 * k, -0.048), ...amber })
      if (!simple) part(0.769, 0.869, 0.263, 0.291, { ...at(0.14, -0.084), ...metal })
      if (!simple) part(0.551, 0.633, 0.173, 0.316, { ...at(-0.228, -0.039), ...blue })
      if (!simple) part(0, 0.463, 0.057, 0.16, { ...at(-0.007, 0.088), ...lattice })
      return
    }

    case '1357.HK': {
      part(0, 1, 0.276, 0.208, { ...at(-0.093, -0.125), ...lattice })
      for (const n of signs)
        part(0, 0.561, 0.057, 0.127, { ...at(0.012 + 0.207 * n, 0.127), ...metal })
      part(0.503, 0.589, 0.48, 0.16, { ...at(0.011, 0.134), ...ivory })
      part(0.783, 0.935, 0.162, 0.167, { ...at(-0.12, -0.031), ...metal, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.329 + 0.093 * k, 0.117, 0.076, {
            ...at(0.016 + 0.095 * k, 0.093 + 0.036 * k),
            ...clear,
            yaw: -0.146,
          })
      if (!simple) part(0, 0.097, 0.441, 0.161, { ...at(0.011, 0.174), ...stone })
      if (!simple) part(0.77, 0.927, 0.108, 0.112, { ...at(-0.102, -0.016), ...blue, round: true })
      if (!simple) part(0, 0.733, 0.196, 0.168, { ...at(0.161, -0.162), ...glass })
      return
    }

    case '0371.HK': {
      part(0, 1, 0.251, 0.211, { ...at(-0.143, -0.147), ...clear })
      part(0, 0.537, 0.291, 0.286, { ...at(0.123, -0.077), ...planted, profile: taper(0.694) })
      for (const n of signs)
        part(0, 0.176, 0.231, 0.229, { ...at(0.157 * n, 0.166), ...pool, round: true })
      if (!simple)
        for (const n of signs)
          part(0.144, 0.184, 0.26, 0.258, {
            ...at(0.158 * n, 0.165),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.073, 0.06, 0.427, { ...at(0.006, 0.082), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.312 - 0.11 * k, 0.176, 0.267, { ...at(0.04 + 0.08 * k, -0.063), ...planted })
      if (!simple) part(0.918, 0.993, 0.302, 0.237, { ...at(-0.142, -0.168), ...planted })
      if (!simple) part(0.651, 0.704, 0.247, 0.195, { ...at(-0.152, -0.112), ...blue })
      return
    }

    case '6935.HK': {
      part(0, 1, 0.151, 0.167, { ...at(-0.036, -0.127), ...{ ...metal, skin: s.truss } })
      part(0.539, 0.762, 0.191, 0.185, { ...at(-0.029, 0.022), ...metal })
      for (const n of signs)
        part(0.597, 0.671, 0.254, 0.232, { ...at(-0.013 + 0.185 * n, 0.053), ...blue })
      part(0, 0.183, 0.373, 0.37, { ...at(-0.013, 0.049), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.645, 0.692, 0.211, 0.054, {
              ...at(-0.013 + 0.223 * n, 0.054 + 0.078 * k),
              ...{ ...glass, skin: 6 },
            })
      if (!simple)
        part(0.134, 0.23, 0.412, 0.41, { ...at(-0.014, 0.041), ...metal, round: true, ring: true })
      if (!simple) part(0.742, 0.813, 0.117, 0.143, { ...at(-0.01, 0.012), ...amber })
      if (!simple) part(0.772, 0.918, 0.082, 0.081, { ...at(-0.013, -0.056), ...glass })
      return
    }

    case '6098.HK': {
      part(0, 1, 0.197, 0.216, { ...at(-0.167, -0.074), ...clear })
      part(0, 0.721, 0.148, 0.255, { ...at(0.189, -0.063), ...stone })
      part(0.219, 0.277, 0.412, 0.176, { ...at(0.006, 0.136), ...glass })
      for (const n of signs)
        part(0, 0.231, 0.04, 0.061, { ...at(0.009 + 0.163 * n, 0.126), ...metal })
      if (!simple)
        part(0, 0.178, 0.108, 0.148, { ...at(0.21, 0.109), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0, 0.083, 0.223, 0.098, { ...at(-0.157, 0.238), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.58, 0.79, 0.048, 0.152, { ...at(-0.169 + 0.082 * k, -0.024), ...ivory })
      if (!simple) part(0.56, 0.612, 0.184, 0.223, { ...at(0.188, 0.024), ...pool })
      return
    }

    case '3355.HK': {
      part(0, 1, 0.28, 0.263, { ...at(-0.08, -0.149), ...{ ...stone, skin: s.rack } })
      part(0, 0.389, 0.347, 0.292, { ...at(0.033, 0.067), ...metal })
      for (const n of signs)
        part(0.096, 0.297, 0.135, 0.084, { ...at(0.04 + 0.078 * n, 0.206), ...lattice })
      part(0.303, 0.377, 0.269, 0.177, { ...at(0.036, 0.246), ...rail, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.168, 0.253, 0.078, 0.094, { ...at(0.04 + 0.081 * n, 0.236), ...amber })
      if (!simple) part(0.337, 0.451, 0.35, 0.29, { ...at(0.043, 0.067), ...ivory })
      if (!simple) part(0.729, 0.827, 0.34, 0.243, { ...at(-0.096, -0.109), ...glass })
      if (!simple) part(0, 0.631, 0.167, 0.267, { ...at(0.187, -0.131), ...stone })
      return
    }

    case '3899.HK': {
      part(0, 1, 0.179, 0.269, { ...at(-0.14, -0.073), ...{ ...stone, skin: s.rack } })
      part(0, 0.157, 0.279, 0.264, { ...at(0.108, 0.101), ...metal })
      part(0.146, 0.665, 0.188, 0.182, { ...at(0.108, 0.102), ...ivory, round: true })
      part(0.599, 0.682, 0.271, 0.261, { ...at(0.109, 0.095), ...{ ...metal, skin: s.truss } })
      part(0.298, 0.422, 0.31, 0.098, { ...at(0.013, -0.059), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.131, 0.641, 0.046, 0.194, {
            ...at(0.108 + n * 0.112, 0.117),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple)
        part(0.366, 0.41, 0.27, 0.265, { ...at(0.11, 0.096), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.312, 0.176, 0.249, { ...at(0.187, -0.093), ...clear })
      if (!simple) part(0.803, 0.851, 0.213, 0.312, { ...at(-0.15, -0.061), ...amber })
      return
    }

    case '1164.HK': {
      part(0, 1, 0.108, 0.175, {
        ...at(-0.164, -0.09),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.571),
      })
      part(0, 0.136, 0.604, 0.397, { ...at(0.003, 0.024), ...stone, yaw: 0.148 })
      part(0, 0.247, 0.464, 0.337, { ...at(-0.079, -0.024), ...sand, yaw: 0.159 })
      part(0, 0.38, 0.292, 0.273, { ...at(-0.134, -0.065), ...sand, yaw: 0.122 })
      part(0, 0.331, 0.128, 0.213, { ...at(0.174, 0.068), ...glass })
      if (!simple) part(0.73, 0.876, 0.213, 0.208, { ...at(-0.168, -0.087), ...lattice })
      if (!simple)
        part(0.843, 0.925, 0.236, 0.247, { ...at(-0.167, -0.088), ...stone, profile: taper(0.432) })
      if (!simple) part(0.287, 0.364, 0.183, 0.153, { ...at(0.168, 0.162), ...metal })
      if (!simple) part(0, 0.038, 0.323, 0.099, { ...at(-0.116, 0.218), ...planted })
      return
    }

    case '0525.HK': {
      part(0, 0.792, 0.154, 0.171, { ...at(-0.181, -0.12), ...stone })
      part(0.765, 1, 0.246, 0.241, { ...at(-0.181, -0.12), ...{ ...ivory, skin: s.clock } })
      part(0, 0.387, 0.08, 0.35, { ...at(0.073, 0.024), ...{ ...metal, skin: s.truss } })
      part(0.328, 0.414, 0.387, 0.513, { ...at(0.096, 0.014), ...metal })
      part(0, 0.124, 0.115, 0.567, { ...at(-0.057, 0.049), ...ivory })
      part(0, 0.032, 0.098, 0.521, { ...at(0.214, 0.026), ...stone })
      if (!simple)
        part(0.09, 0.153, 0.123, 0.134, { ...at(-0.059, 0.256), ...glass, profile: taper(0.863) })
      if (!simple) part(0.076, 0.118, 0.13, 0.326, { ...at(-0.058, -0.037), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.01, 0.067, 0.024, 0.547, { ...at(0.224 + n * 0.036, 0.019), ...metal })
      if (!simple)
        part(0.937, 0.998, 0.258, 0.261, {
          ...at(-0.168, -0.104),
          ...lattice,
          profile: taper(0.417),
        })
      if (!simple) part(0, 0.073, 0.119, 0.417, { ...at(0.064, 0.115), ...stone })
      return
    }

    case '2676.HK': {
      part(0, 1, 0.26, 0.204, { ...at(-0.122, -0.165), ...{ ...glass, skin: 6 } })
      part(0, 0.154, 0.383, 0.307, { ...at(0.036, 0.119), ...blue })
      part(0.298, 0.401, 0.259, 0.261, { ...at(0.032, 0.132), ...metal, round: true })
      part(0.142, 0.321, 0.041, 0.044, { ...at(0.032, 0.132), ...{ ...metal, skin: s.truss } })
      part(0, 0.409, 0.214, 0.112, { ...at(0.049, -0.121), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.13, 0.33, 0.029, 0.037, { ...at(0.028 + 0.126 * n, 0.022), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.13, 0.33, 0.029, 0.037, { ...at(0.028 + 0.126 * n, 0.224), ...metal })
      if (!simple)
        part(0.373, 0.439, 0.223, 0.221, { ...at(0.032, 0.134), ...amber, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.305, 0.348, 0.026, 0.157, { ...at(0.118 + 0.042 * n, -0.05), ...amber })
      if (!simple) part(0.701, 0.782, 0.29, 0.316, { ...at(-0.125, -0.114), ...glass })
      return
    }

    case '6127.HK': {
      part(0, 1, 0.341, 0.239, { ...at(-0.099, -0.127), ...ivory, cap: s.clinic })
      part(0, 0.483, 0.237, 0.299, { ...at(0.17, 0.022), ...metal })
      part(0, 0.267, 0.213, 0.148, { ...at(-0.193, 0.112), ...clear, yaw: 0.342 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.439, 0.699, 0.083, 0.069, { ...at(-0.105 + 0.106 * k, -0.014), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.452, 0.542, 0.083, 0.167, {
            ...at(0.162 + 0.057 * n, 0.04),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0, 0.055, 0.389, 0.184, { ...at(0.004, 0.169), ...planted })
      if (!simple) part(0.133, 0.195, 0.201, 0.104, { ...at(-0.112, 0.172), ...metal })
      if (!simple) part(0.766, 0.816, 0.379, 0.274, { ...at(-0.118, -0.127), ...blue })
      return
    }

    case '0956.HK': {
      part(0, 0.866, 0.099, 0.106, {
        ...at(-0.166, 0.032),
        ...ivory,
        round: true,
        profile: taper(0.481),
      })
      part(0.823, 0.914, 0.071, 0.221, { ...at(-0.166, 0.053), ...metal })
      part(0, 0.709, 0.08, 0.088, {
        ...at(0.149, -0.093),
        ...ivory,
        round: true,
        profile: taper(0.57),
      })
      part(0.657, 0.74, 0.059, 0.173, { ...at(0.15, -0.075), ...metal })
      part(0.604, 1, 0.031, 0.035, { ...at(-0.167, 0.15), ...ivory })
      part(0, 0.146, 0.531, 0.34, { ...at(0.012, 0.016), ...planted, profile: taper(0.69, 0.81) })
      if (!simple) part(0.857, 0.892, 0.309, 0.046, { ...at(-0.171, 0.155), ...ivory, yaw: 0.191 })
      if (!simple) part(0.489, 0.834, 0.031, 0.034, { ...at(0.148, 0.026), ...ivory })
      if (!simple) part(0.661, 0.689, 0.246, 0.043, { ...at(0.143, 0.026), ...ivory, yaw: -0.217 })
      if (!simple) part(0, 0.267, 0.202, 0.114, { ...at(0.017, 0.012), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.086, 0.174, 0.178, 0.163, { ...at(-0.009 + 0.143 * n, 0.076), ...sand })
      return
    }

    case '0512.HK': {
      part(0, 1, 0.217, 0.211, { ...at(0.14, -0.092), ...ivory, cap: s.clinic })
      for (const n of signs)
        part(0, 0.547 + 0.091 * n, 0.212, 0.212, {
          ...at(-0.147, 0.139 * n),
          ...clear,
          round: true,
        })
      part(0, 0.517, 0.213, 0.184, { ...at(0.13, 0.118), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.263 + 0.091 * k, 0.298 + 0.091 * k, 0.037, 0.067, {
              ...at(-0.039, 0.135 * n),
              ...metal,
            })
      if (!simple)
        for (const n of signs)
          part(0.499 + 0.09 * n, 0.586 + 0.09 * n, 0.226, 0.227, {
            ...at(-0.147, 0.139 * n),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.219, 0.186, 0.127, { ...at(0.046, 0.02), ...blue })
      if (!simple) part(0.413, 0.487, 0.289, 0.219, { ...at(0.144, 0.11), ...metal })
      return
    }

    case '2507.HK': {
      part(0, 1, 0.139, 0.184, { ...at(-0.225, -0.132), ...glass })
      part(0.446, 0.539, 0.483, 0.314, { ...at(0.061, -0.122), ...stone })
      for (const n of signs)
        part(0, 0.493, 0.064, 0.272, {
          ...at(0.043 + 0.193 * n, -0.133),
          ...{ ...stone, skin: s.rack },
        })
      part(0, 0.154, 0.11, 0.489, { ...at(0.034, 0.074), ...ivory, round: true })
      part(0.09, 0.154, 0.568, 0.103, { ...at(0.022, 0.133), ...ivory })
      if (!simple) part(0.14, 0.218, 0.105, 0.195, { ...at(0.036, 0.144), ...clear, round: true })
      if (!simple)
        part(0.147, 0.293, 0.074, 0.167, { ...at(0.035, -0.108), ...blue, profile: taper(0.241) })
      if (!simple)
        for (const n of signs)
          part(0.042, 0.384, 0.096, 0.084, { ...at(0.035 + 0.155 * n, 0.014), ...clear })
      if (!simple) part(0.751, 0.897, 0.177, 0.216, { ...at(-0.219, -0.141), ...blue })
      return
    }

    case '0699.HK': {
      part(0, 1, 0.327, 0.184, { ...at(0.014, -0.121), ...lattice })
      part(0, 0.246, 0.359, 0.348, { ...at(0.013, 0.135), ...metal, round: true, ring: true })
      part(0, 0.289, 0.14, 0.136, { ...at(0.013, 0.135), ...stone, round: true })
      for (const n of signs)
        part(0.274, 0.884, 0.072, 0.129, { ...at(0.081 * n, -0.014), ...blue, yaw: -0.526 * n })
      if (!simple) part(0.221, 0.372, 0.203, 0.135, { ...at(0, -0.013), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.163, 0.201, 0.038, 0.32, { ...at(0.013, 0.134), ...metal, yaw: 1.048 * k })
      if (!simple) part(0.237, 0.319, 0.111, 0.107, { ...at(0.02, 0.131), ...ivory, round: true })
      if (!simple)
        part(0, 0.481, 0.134, 0.167, { ...at(0.166, 0.02), ...{ ...stone, skin: s.rack } })
      return
    }

    case '3369.HK': {
      part(0, 1, 0.157, 0.213, {
        ...at(-0.163, -0.132),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.534),
      })
      part(0.681, 0.759, 0.084, 0.506, { ...at(-0.082, 0.044), ...amber, yaw: 0.397 })
      part(0, 0.086, 0.72, 0.221, { ...at(0, 0.171), ...pool, exposedTop: true })
      part(0.051, 0.214, 0.659, 0.152, { ...at(0.027, 0.17), ...lattice, profile: flare(0.641) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.176, 0.267, 0.14, 0.133, { ...at(0.022 + 0.178 * k, 0.169), ...sand })
      if (!simple) part(0.346, 0.737, 0.037, 0.055, { ...at(-0.012, 0.219), ...metal })
      if (!simple) part(0.308, 0.426, 0.1, 0.08, { ...at(-0.017, 0.211), ...stone })
      if (!simple)
        part(0, 0.357, 0.317, 0.189, { ...at(0.114, -0.167), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.526, 0.601, 0.186, 0.082, { ...at(-0.096, -0.106), ...metal })
      return
    }

    case '6049.HK': {
      part(0, 1, 0.193, 0.247, { ...at(-0.191, -0.089), ...clear })
      part(0, 0.802, 0.163, 0.214, { ...at(0.006, -0.144), ...glass })
      part(0, 0.584, 0.139, 0.209, { ...at(0.186, 0.018), ...lattice })
      part(0.221, 0.297, 0.553, 0.11, { ...at(0.006, 0.076), ...planted })
      part(0.211, 0.293, 0.192, 0.169, { ...at(0.032, 0.171), ...metal })
      part(0, 0.039, 0.498, 0.113, { ...at(0.051, 0.253), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.268, 0.047, 0.063, { ...at(0.023 + 0.156 * n, 0.091), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0, 0.287, 0.029, 0.04, { ...at(0.004 + 0.063 * n, 0.195), ...stone })
      if (!simple) part(0.251, 0.323, 0.211, 0.175, { ...at(0.024, 0.19), ...planted })
      if (!simple) part(0.692, 0.748, 0.262, 0.299, { ...at(-0.178, -0.091), ...metal })
      return
    }
    default:
      plan satisfies never
  }
}
