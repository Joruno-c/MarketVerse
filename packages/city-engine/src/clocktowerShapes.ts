import type { ClocktowerStudiesPlan } from './clocktowerSites'
import type { SiteParts } from './siteParts'
export function clocktowerShape(plan: ClocktowerStudiesPlan, model: SiteParts) {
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
    case '0811.HK': {
      part(0, 0.752, 0.142, 0.316, { ...at(-0.138, -0.044), ...red, yaw: 0.092 })
      part(0, 1, 0.164, 0.363, { ...at(0.005, -0.021), ...blue, yaw: 0.148 })
      part(0, 0.894, 0.119, 0.351, { ...at(0.167, 0.023), ...ivory, yaw: 0.044 })
      part(0, 0.261, 0.373, 0.216, { ...at(-0.051, 0.068), ...sand, yaw: -0.113 })
      if (!simple)
        for (const n of signs)
          part(0.683 + 0.112 * n, 0.718 + 0.112 * n, 0.171, 0.099, {
            ...at(0.028, 0.137),
            ...amber,
            yaw: 0.117,
          })
      if (!simple) part(0.214, 0.279, 0.317, 0.104, { ...at(-0.029, 0.161), ...ivory, yaw: -0.223 })
      if (!simple)
        part(0.2, 0.447, 0.114, 0.178, {
          ...at(-0.177, 0.113),
          ...ivory,
          yaw: 0.375,
          profile: taper(0.262, 0.83),
        })
      if (!simple) part(0.434, 0.522, 0.171, 0.071, { ...at(-0.114, 0.091), ...stone })
      if (!simple) part(0.653, 0.746, 0.142, 0.089, { ...at(0.15, 0.166), ...red })
      return
    }

    case '6658.HK': {
      part(0, 0.635, 0.269, 0.272, {
        ...at(-0.108, -0.032),
        ...sand,
        round: true,
        profile: flare(0.65),
      })
      part(0.584, 0.831, 0.274, 0.283, {
        ...at(-0.109, -0.033),
        ...sand,
        round: true,
        profile: taper(0.585),
      })
      part(0.804, 0.904, 0.23, 0.201, { ...at(-0.109, -0.032), ...planted, round: true })
      part(0.861, 1, 0.109, 0.128, {
        ...at(-0.073, -0.058),
        ...planted,
        yaw: 0.41,
        profile: taper(0.452, 0.699),
      })
      part(0, 0.537, 0.202, 0.301, { ...at(0.139, -0.031), ...metal })
      if (!simple)
        part(0.88, 0.968, 0.138, 0.084, { ...at(-0.168, -0.007), ...planted, yaw: -0.37 })
      if (!simple) part(0.308, 0.424, 0.295, 0.216, { ...at(0.095, 0.092), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.181, 0.088, 0.094, {
            ...at(0.085 + 0.096 * k, 0.142),
            ...amber,
            round: true,
            profile: taper(0.788),
          })
      if (!simple)
        part(0.321, 0.379, 0.261, 0.279, {
          ...at(-0.105, -0.031),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple) part(0.47, 0.572, 0.218, 0.291, { ...at(0.15, -0.053), ...glass })
      return
    }

    case '6865.HK': {
      part(0, 0.5, 0.487, 0.192, { ...at(-0.014, -0.086), ...metal })
      for (const k of [-1, 0, 1])
        part(0, 0.818 + 0.091 * k, 0.129, 0.231, {
          ...at(0.145 * k, 0.047 + 0.037 * k),
          ...{ ...blue, skin: s.cooler },
          yaw: -0.198,
        })
      part(0.822, 1, 0.143, 0.267, { ...at(0.142, 0.083), ...glass, yaw: -0.199 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.248, 0.694 + 0.071 * k, 0.117, 0.157, {
            ...at(0.145 * k, 0.124 + 0.033 * k),
            ...clear,
            yaw: -0.197,
          })
      if (!simple) part(0.113, 0.396, 0.186, 0.156, { ...at(-0.169, -0.029), ...amber })
      if (!simple) part(0, 0.168, 0.447, 0.146, { ...at(0.008, 0.127), ...metal })
      if (!simple) part(0.064, 0.184, 0.128, 0.111, { ...at(-0.179, 0.138), ...red })
      if (!simple)
        part(0.338, 0.564, 0.209, 0.207, { ...at(0.074, -0.13), ...{ ...metal, skin: s.truss } })
      return
    }

    case '9615.HK': {
      part(0, 0.714, 0.331, 0.178, { ...at(0.001, -0.113), ...ivory })
      part(0.653, 1, 0.166, 0.195, { ...at(0.025, -0.104), ...{ ...blue, skin: s.cooler } })
      part(0.549, 0.77, 0.413, 0.167, { ...at(0.012, 0.039), ...stone })
      for (const n of signs)
        part(0.565, 0.808, 0.125, 0.174, { ...at(0.018 + 0.108 * n, 0.115), ...pool, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.167, 0.125, 0.297, { ...at(0.012 + 0.16 * n, 0.068), ...metal })
      if (!simple) part(0.14, 0.319, 0.119, 0.134, { ...at(-0.149, 0.138), ...amber })
      if (!simple) part(0.14, 0.446, 0.109, 0.119, { ...at(0.174, 0.138), ...red })
      if (!simple)
        for (const n of signs)
          part(0.642, 0.736, 0.148, 0.193, {
            ...at(0.018 + 0.108 * n, 0.134),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple) part(0.739, 0.855, 0.282, 0.166, { ...at(0.027, -0.044), ...glass })
      return
    }

    case '0041.HK': {
      part(0, 0.31, 0.493, 0.288, { ...at(-0.024, 0.049), ...sand, yaw: -0.069 })
      part(0.189, 0.877, 0.224, 0.271, { ...at(0.109, -0.038), ...lattice, yaw: 0.083 })
      part(0.825, 1, 0.235, 0.246, {
        ...at(0.109, -0.038),
        ...ivory,
        round: true,
        profile: taper(0.347),
      })
      part(0.216, 0.625, 0.159, 0.284, { ...at(-0.158, -0.058), ...glass })
      if (!simple)
        part(0.856, 0.928, 0.246, 0.262, {
          ...at(0.109, -0.038),
          ...metal,
          round: true,
          profile: taper(0.771),
        })
      if (!simple)
        part(0.923, 0.969, 0.191, 0.204, {
          ...at(0.108, -0.038),
          ...clear,
          round: true,
          profile: taper(0.654),
        })
      if (!simple) part(0.352, 0.465, 0.261, 0.119, { ...at(-0.022, -0.008), ...clear })
      if (!simple) part(0.104, 0.334, 0.265, 0.171, { ...at(-0.101, 0.118), ...stone, yaw: 0.214 })
      if (!simple) part(0.096, 0.281, 0.166, 0.154, { ...at(0.124, 0.113), ...clear, yaw: -0.111 })
      if (!simple) part(0.538, 0.649, 0.174, 0.253, { ...at(-0.155, -0.093), ...sand })
      return
    }

    case '0108.HK': {
      part(0, 0.832, 0.187, 0.249, { ...at(-0.147, -0.059), ...sand })
      part(0, 1, 0.231, 0.251, { ...at(0.132, -0.061), ...metal })
      part(0, 0.714, 0.181, 0.182, { ...at(0.001, -0.097), ...clear })
      part(0, 0.226, 0.201, 0.224, { ...at(0.021, 0.094), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.4, 0.833 + 0.094 * n, 0.032, 0.106, { ...at(0.024 + 0.112 * n, 0.036), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.263, 0.492, 0.057, 0.119, {
            ...at(0.021 + 0.07 * n, 0.068),
            ...metal,
            yaw: -0.215 * n,
          })
      if (!simple) part(0.164, 0.379, 0.042, 0.099, { ...at(0.023, 0.081), ...ivory })
      if (!simple) part(0.184, 0.271, 0.168, 0.176, { ...at(0.009, 0.109), ...pool, round: true })
      if (!simple) part(0.766, 0.862, 0.241, 0.161, { ...at(0.133, 0.007), ...lattice })
      return
    }

    case '0467.HK': {
      part(0, 0.116, 0.524, 0.348, { ...at(-0.039, -0.041), ...stone })
      part(0.077, 0.637, 0.25, 0.234, {
        ...at(-0.078, -0.08),
        ...{ ...metal, skin: s.truss },
        yaw: -0.048,
        profile: taper(0.522),
      })
      part(0.581, 0.94, 0.124, 0.129, {
        ...at(-0.078, -0.08),
        ...{ ...metal, skin: s.truss },
        yaw: -0.048,
        profile: taper(0.703),
      })
      part(0.865, 1, 0.161, 0.171, { ...at(-0.079, -0.079), ...amber })
      part(0, 0.384, 0.183, 0.174, { ...at(0.161, -0.062), ...metal, round: true })
      if (!simple) part(0.092, 0.348, 0.187, 0.173, { ...at(0.113, 0.104), ...ivory, round: true })
      if (!simple) part(0.219, 0.299, 0.074, 0.206, { ...at(0.181, 0.017), ...amber })
      if (!simple) part(0.105, 0.212, 0.329, 0.064, { ...at(-0.003, 0.088), ...blue })
      if (!simple) part(0, 0.162, 0.054, 0.178, { ...at(-0.123, 0.091), ...metal })
      if (!simple) part(0.514, 0.598, 0.19, 0.193, { ...at(-0.078, -0.073), ...red })
      return
    }

    case '6666.HK': {
      part(0, 1, 0.177, 0.295, { ...at(-0.172, -0.036), ...ivory, yaw: 0.178 })
      part(0, 0.753, 0.287, 0.159, { ...at(0.088, -0.112), ...sand, yaw: -0.239 })
      part(0, 0.502, 0.136, 0.198, { ...at(0.188, 0.056), ...glass })
      part(0, 0.133, 0.407, 0.249, { ...at(-0.003, 0.042), ...planted })
      if (!simple) part(0.226, 0.282, 0.309, 0.151, { ...at(-0.032, 0.144), ...amber, yaw: -0.143 })
      if (!simple)
        for (const n of signs)
          part(0, 0.256, 0.041, 0.094, { ...at(-0.029 + 0.115 * n, 0.126), ...metal })
      if (!simple) part(0, 0.208, 0.151, 0.156, { ...at(0.159, 0.133), ...clear })
      if (!simple)
        part(0.09, 0.346, 0.107, 0.11, {
          ...at(-0.017, -0.006),
          ...planted,
          round: true,
          profile: taper(0.44),
        })
      if (!simple) part(0.571, 0.702, 0.164, 0.167, { ...at(-0.19, 0.065), ...lattice, yaw: 0.178 })
      if (!simple) part(0.609, 0.721, 0.324, 0.198, { ...at(0.063, -0.084), ...ivory, yaw: -0.232 })
      return
    }

    case '1368.HK': {
      part(0, 0.262, 0.441, 0.293, { ...at(-0.047, 0.003), ...ivory, round: true })
      part(0.192, 1, 0.184, 0.216, { ...at(-0.176, -0.036), ...stone, yaw: -0.147 })
      part(0.201, 0.619, 0.28, 0.234, {
        ...at(0.009, 0.024),
        ...{ ...stone, skin: s.rack },
        yaw: 0.049,
        profile: taper(0.496, 0.918),
      })
      part(0, 0.361, 0.172, 0.226, { ...at(0.178, 0.028), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.337 + 0.071 * n, 0.411 + 0.074 * n, 0.113, 0.106, {
            ...at(-0.003 + 0.059 * n, 0.124),
            ...red,
            yaw: 0.193 * n,
          })
      if (!simple) part(0.528, 0.618, 0.192, 0.141, { ...at(-0.116, 0.1), ...red })
      if (!simple) part(0.67, 0.837, 0.174, 0.132, { ...at(-0.192, 0.066), ...glass })
      if (!simple)
        part(0.103, 0.162, 0.533, 0.299, { ...at(0.01, 0.024), ...blue, round: true, ring: true })
      if (!simple) part(0.513, 0.685, 0.175, 0.214, { ...at(0.019, 0.014), ...metal, yaw: 0.066 })
      return
    }

    case '0517.HK': {
      part(0, 0.749, 0.176, 0.185, { ...at(-0.169, -0.062), ...red, round: true })
      part(0, 1, 0.151, 0.163, { ...at(-0.014, -0.099), ...metal, round: true })
      part(0, 0.578, 0.167, 0.191, { ...at(0.152, -0.04), ...blue, round: true })
      part(0, 0.363, 0.363, 0.137, { ...at(0.047, 0.112), ...metal, yaw: 0.154 })
      if (!simple) part(0.116, 0.498, 0.221, 0.056, { ...at(-0.124, 0.138), ...amber, yaw: 0.11 })
      if (!simple) part(0.188, 0.41, 0.216, 0.053, { ...at(0.055, 0.163), ...red, yaw: 0.123 })
      if (!simple) part(0.092, 0.445, 0.082, 0.094, { ...at(0.187, 0.154), ...sand })
      if (!simple)
        part(0.61, 0.662, 0.194, 0.203, { ...at(-0.17, -0.063), ...ivory, round: true, ring: true })
      if (!simple)
        part(0.753, 0.823, 0.176, 0.182, { ...at(-0.011, -0.105), ...red, round: true, ring: true })
      if (!simple)
        part(0.384, 0.451, 0.185, 0.214, { ...at(0.15, -0.039), ...clear, round: true, ring: true })
      if (!simple) part(0, 0.158, 0.283, 0.184, { ...at(-0.081, 0.021), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
