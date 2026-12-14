import * as T from 'three'
import { precipitation } from './precipitation'
import { bindWeatherRoad } from './weatherRoad'
import { stream } from './streetLife'

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog'

// Aerial camera orbits roughly 61 units from its target.
const atmosphere = {
  clear: {
    horizon: [0xadd5eb, 0x183153],
    aerial: [56, 91],
  },
  cloudy: {
    horizon: [0xb6c8da, 0x34425b],
    aerial: [50, 86],
  },
  rain: {
    horizon: [0x889dab, 0x294565],
    aerial: [48, 80],
  },
  snow: {
    horizon: [0xd7e5ec, 0x5a7294],
    aerial: [49, 81],
  },
  fog: {
    horizon: [0xc1cdd3, 0x55647b],
    aerial: [44, 73],
  },
}

function noiseTile() {
  const side = 128
  const bytes = new Uint8Array(side * side * 2)
  const random = stream('clouds')
  for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256
  const tile = new T.DataTexture(bytes, side, side, T.RGFormat)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipMapLinearFilter
  tile.generateMipmaps = true
  tile.needsUpdate = true
  return tile
}

/** All simulation inputs are local. Supply the same seconds to freeze for a photo. */
export function createWeather(mode: Weather, day: boolean, high: boolean) {
  const group = new T.Group()
  group.name = 'weather-' + mode
  const config = atmosphere[mode]
  const horizon = config.horizon[day ? 0 : 1]
  const fog = new T.Fog(horizon, config.aerial[0], config.aerial[1])
  fog.name = mode
  const tile = mode === 'rain' || mode === 'snow' ? noiseTile() : undefined
  const time = { value: 0 }
  const drops =
    mode === 'rain' || mode === 'snow' ? precipitation(mode, day, high, time) : undefined
  if (drops) group.add(drops)

  return {
    group,
    fog,
    update(_camera: T.Camera, seconds: number) {
      time.value = seconds
    },
    shade(roads: T.Group) {
      roads.userData.raining = mode === 'rain'
      const release = tile && bindWeatherRoad(roads, mode, day, tile, time)
      if (mode !== 'rain') return release
      return () => {
        delete roads.userData.raining
        release?.()
      }
    },
    dispose() {
      tile?.dispose()
      drops?.geometry.dispose()
      drops?.material.dispose()
    },
  }
}
