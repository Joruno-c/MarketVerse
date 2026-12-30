import type { QuaybridgeStudiesPlan } from './quaybridgeSites'
import type { SiteParts } from './siteParts'
export function quaybridgeShape(plan: QuaybridgeStudiesPlan, model: SiteParts) {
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
    case '1833.HK': {
      part(0, 0.829, 0.159, 0.239, { ...at(-0.169, -0.034), ...blue, yaw: 0.35 })
      part(0, 1, 0.182, 0.261, { ...at(0.146, -0.047), ...glass, yaw: -0.296 })
      part(0.421, 0.542, 0.32, 0.114, { ...at(-0.012, -0.019), ...clear })
      part(0, 0.173, 0.474, 0.167, { ...at(0.002, 0.083), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.09, 0.341 - 0.065 * k, 0.118, 0.156, { ...at(0.151 * k, 0.138), ...ivory })
      if (!simple) part(0.52, 0.767, 0.137, 0.059, { ...at(-0.143, 0.062), ...pool, yaw: 0.353 })
      if (!simple) part(0.467, 0.812, 0.145, 0.067, { ...at(0.126, 0.075), ...blue, yaw: -0.287 })
      if (!simple)
        part(0.537, 0.623, 0.315, 0.073, { ...at(-0.009, -0.076), ...metal, yaw: -0.067 })
      if (!simple) part(0.194, 0.472, 0.031, 0.102, { ...at(-0.083, 0.01), ...amber })
      return
    }

    case '2692.HK': {
      part(0, 0.961, 0.146, 0.151, { ...at(-0.057, 0.033), ...stone, round: true })
      part(0.543, 0.735, 0.305, 0.294, { ...at(-0.057, 0.032), ...metal, round: true, ring: true })
      part(0, 0.738, 0.194, 0.241, { ...at(0.153, -0.073), ...glass })
      part(0.867, 1, 0.172, 0.178, { ...at(-0.06, 0.019), ...metal, round: true })
      part(0, 0.348, 0.203, 0.197, { ...at(-0.157, 0.074), ...amber, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.608, 0.722, 0.074, 0.089, { ...at(-0.057 + 0.161 * n, 0.031), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.603, 0.726, 0.078, 0.072, { ...at(-0.057, 0.031 + 0.149 * n), ...metal })
      if (!simple)
        part(0.28, 0.453, 0.16, 0.167, { ...at(0.101, 0.016), ...ivory, round: true, ring: true })
      if (!simple) part(0.658, 0.818, 0.233, 0.201, { ...at(0.122, -0.102), ...blue })
      if (!simple)
        part(0.155, 0.302, 0.331, 0.248, {
          ...at(-0.028, -0.023),
          ...clear,
          round: true,
          ring: true,
        })
      return
    }

    case '1905.HK': {
      part(0, 0.803, 0.207, 0.304, { ...at(-0.135, -0.038), ...glass, yaw: 0.075 })
      part(0, 1, 0.209, 0.267, { ...at(0.05, -0.076), ...lattice, yaw: -0.167 })
      part(0.127, 0.956, 0.064, 0.169, { ...at(0.075, 0.026), ...blue, yaw: -0.165 })
      part(0, 0.299, 0.201, 0.205, { ...at(0.138, 0.08), ...metal })
      if (!simple)
        part(0.278, 0.501, 0.083, 0.152, { ...at(0.179, 0.102), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.469, 0.532, 0.151, 0.078, { ...at(0.163, 0.114), ...amber, yaw: -0.147 })
      if (!simple) part(0, 0.247, 0.252, 0.177, { ...at(-0.053, 0.078), ...clear })
      if (!simple) part(0.61, 0.69, 0.254, 0.166, { ...at(-0.103, 0.034), ...metal, yaw: 0.078 })
      if (!simple) part(0.851, 0.936, 0.25, 0.187, { ...at(0.049, -0.029), ...glass, yaw: -0.175 })
      return
    }

    case '0754.HK': {
      part(0, 1, 0.419, 0.119, { ...at(-0.018, -0.14), ...lattice })
      part(0, 0.732, 0.152, 0.301, { ...at(-0.175, 0.021), ...sand })
      part(0, 0.513, 0.187, 0.31, { ...at(0.158, 0.013), ...glass })
      part(0, 0.128, 0.399, 0.299, { ...at(-0.002, 0.001), ...stone })
      if (!simple) part(0.098, 0.195, 0.223, 0.203, { ...at(-0.029, 0.003), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.142, 0.269, 0.093, 0.243, { ...at(0.114 * n, 0.021), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.251, 0.381, 0.099, 0.276, { ...at(0.147 * n, 0.02), ...metal })
      if (!simple) part(0.454, 0.548, 0.196, 0.293, { ...at(-0.177, 0.049), ...sand })
      if (!simple) part(0, 0.246, 0.174, 0.127, { ...at(0.076, 0.139), ...amber, yaw: -0.251 })
      if (!simple) part(0, 0.081, 0.213, 0.101, { ...at(0.018, 0.194), ...metal })
      if (!simple) part(0.632, 0.768, 0.419, 0.126, { ...at(-0.016, -0.114), ...clear })
      return
    }

    case '9981.HK': {
      part(0, 1, 0.263, 0.245, {
        ...at(-0.048, -0.077),
        ...clear,
        round: true,
        profile: taper(0.612),
      })
      part(0, 0.584, 0.342, 0.333, { ...at(-0.039, -0.051), ...blue, round: true })
      part(0, 0.794, 0.152, 0.139, { ...at(0.153, 0.07), ...amber, round: true })
      part(0, 0.718, 0.132, 0.149, { ...at(-0.166, 0.079), ...metal, round: true })
      if (!simple) part(0.133, 0.476, 0.104, 0.166, { ...at(-0.038, 0.09), ...amber })
      if (!simple) part(0.459, 0.739, 0.074, 0.128, { ...at(-0.022, 0.062), ...red })
      if (!simple) part(0.115, 0.289, 0.171, 0.205, { ...at(0.076, 0.083), ...blue })
      if (!simple)
        part(0.566, 0.663, 0.281, 0.278, {
          ...at(-0.046, -0.073),
          ...clear,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.601, 0.693, 0.187, 0.174, { ...at(0.152, 0.071), ...ivory, round: true, ring: true })
      if (!simple) part(0.509, 0.731, 0.153, 0.127, { ...at(-0.121, 0.081), ...clear })
      return
    }

    case '9611.HK': {
      part(0, 0.099, 0.491, 0.371, { ...at(0.008, 0.001), ...planted })
      part(0.084, 1, 0.327, 0.131, { ...at(-0.054, -0.083), ...stone, yaw: -0.051 })
      part(0.029, 0.724, 0.187, 0.179, { ...at(0.093, 0.001), ...lattice, yaw: 0.03 })
      part(0.071, 0.363, 0.222, 0.192, { ...at(-0.122, 0.061), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.703, 0.851, 0.09, 0.103, {
            ...at(-0.137 + 0.051 * n, -0.005),
            ...metal,
            round: true,
          })
      if (!simple) part(0.53, 0.65, 0.079, 0.1, { ...at(-0.14, -0.016), ...pool, round: true })
      if (!simple) part(0.064, 0.247, 0.131, 0.137, { ...at(0.153, 0.114), ...metal })
      if (!simple) part(0.073, 0.204, 0.049, 0.133, { ...at(0.036, 0.104), ...amber })
      if (!simple) part(0.273, 0.39, 0.128, 0.168, { ...at(-0.065, 0.084), ...clear })
      if (!simple) part(0.414, 0.778, 0.084, 0.11, { ...at(0.078, -0.031), ...blue })
      return
    }

    case '0934.HK': {
      part(0, 0.794, 0.239, 0.231, { ...at(-0.149, -0.05), ...ivory, round: true })
      part(0, 0.581, 0.221, 0.203, { ...at(0.111, -0.11), ...ivory, round: true })
      part(0, 0.18, 0.49, 0.088, { ...at(0.007, 0.066), ...metal })
      part(0.123, 1, 0.092, 0.123, { ...at(0.179, 0.115), ...{ ...metal, skin: s.truss } })
      part(0.815, 0.926, 0.228, 0.114, { ...at(0.174, 0.118), ...amber, yaw: 0.171 })
      if (!simple)
        for (const n of signs)
          part(0.346, 0.738, 0.048, 0.056, { ...at(0.146 + 0.122 * n, 0.157), ...metal })
      if (!simple) part(0.611, 0.678, 0.292, 0.097, { ...at(0.153, 0.126), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.105, 0.216, 0.48, 0.033, { ...at(-0.009, 0.077 + 0.032 * n), ...blue })
      if (!simple)
        part(0.632, 0.719, 0.246, 0.239, { ...at(-0.149, -0.05), ...red, round: true, ring: true })
      if (!simple) part(0, 0.073, 0.274, 0.219, { ...at(0.128, 0.082), ...pool })
      return
    }

    case '2506.HK': {
      part(0, 0.265, 0.521, 0.271, { ...at(0.005, 0.003), ...clear })
      part(0.173, 0.454, 0.083, 0.184, { ...at(-0.184, -0.011), ...metal })
      part(0.177, 0.792, 0.083, 0.213, { ...at(-0.088, 0.018), ...blue })
      part(0.17, 1, 0.099, 0.197, { ...at(0.012, -0.009), ...ivory })
      part(0.195, 0.627, 0.098, 0.167, { ...at(0.122, 0.026), ...pool })
      part(0.186, 0.913, 0.081, 0.178, { ...at(0.216, -0.022), ...lattice })
      if (!simple) part(0.424, 0.471, 0.139, 0.192, { ...at(-0.177, 0.049), ...stone })
      if (!simple) part(0.728, 0.814, 0.119, 0.148, { ...at(0.016, 0.038), ...clear })
      if (!simple) part(0.153, 0.296, 0.365, 0.155, { ...at(0.043, 0.102), ...metal })
      if (!simple) part(0.233, 0.321, 0.225, 0.179, { ...at(0.097, -0.074), ...glass })
      return
    }

    case '1216.HK': {
      part(0, 0.854, 0.217, 0.216, { ...at(-0.146, -0.069), ...lattice, round: true })
      part(0, 1, 0.218, 0.241, { ...at(0.141, -0.026), ...glass, round: true })
      part(0, 0.611, 0.295, 0.156, { ...at(-0.01, -0.113), ...metal })
      part(0, 0.439, 0.178, 0.178, { ...at(0.005, 0.057), ...amber, round: true })
      if (!simple)
        part(0, 0.118, 0.508, 0.413, { ...at(0.006, 0.009), ...pool, round: true, ring: true })
      if (!simple) part(0.257, 0.622, 0.197, 0.204, { ...at(-0.149, 0.014), ...glass, yaw: -0.448 })
      if (!simple) part(0, 0.684, 0.154, 0.133, { ...at(0.159, 0.105), ...lattice, yaw: 0.303 })
      if (!simple)
        part(0.307, 0.373, 0.215, 0.2, { ...at(0.002, 0.06), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.156, 0.198, 0.132, { ...at(-0.041, 0.137), ...planted })
      if (!simple) part(0, 0.066, 0.347, 0.211, { ...at(-0.006, 0.039), ...ivory, round: true })
      return
    }

    case '2546.HK': {
      part(0, 0.334, 0.43, 0.291, { ...at(-0.046, -0.047), ...sand })
      part(0.274, 0.546, 0.273, 0.196, { ...at(-0.117, -0.104), ...metal, yaw: 0.146 })
      part(0, 0.966, 0.113, 0.242, { ...at(0.142, -0.027), ...{ ...metal, skin: s.truss } })
      part(0.87, 1, 0.193, 0.153, { ...at(0.148, -0.028), ...metal })
      if (!simple) part(0, 0.227, 0.229, 0.119, { ...at(-0.143, 0.079), ...sand, yaw: 0.311 })
      if (!simple) part(0, 0.109, 0.243, 0.174, { ...at(0.022, 0.125), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.099, 0.147, 0.413, 0.028, {
            ...at(0.011, 0.142 + 0.027 * n),
            ...metal,
            yaw: 0.038,
          })
      if (!simple) part(0.125, 0.259, 0.126, 0.121, { ...at(-0.096, 0.149), ...amber })
      if (!simple)
        part(0.718, 0.827, 0.259, 0.063, { ...at(0.075, -0.041), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.496, 0.664, 0.164, 0.176, { ...at(-0.181, -0.124), ...sand })
      return
    }
    default:
      plan satisfies never
  }
}
