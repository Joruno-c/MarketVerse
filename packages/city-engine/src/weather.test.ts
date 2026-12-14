import * as T from 'three'
import { expect, it, vi } from 'vitest'
import { createWeather } from './weather'

const city = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 180)
type Field = T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>

it.each(['clear', 'cloudy', 'rain', 'snow', 'fog'] as const)(
  'uses the %s aerial fog depth and creates only visible weather fields',
  (mode) => {
    for (const day of [true, false]) {
      const weather = createWeather(mode, day, true)
      const { fog, group } = weather
      expect(fog.name).toBe(mode)
      expect(fog.near).toBeLessThan(fog.far)
      weather.update(city, 10)
      expect(fog.far).toBeGreaterThan(61)
      expect(group.children).toHaveLength(mode === 'snow' || mode === 'rain' ? 1 : 0)
      weather.dispose()
    }
  },
)

it.each(['rain', 'snow'] as const)(
  'keeps %s deterministic and the same simulated instant across quality levels',
  (mode) => {
    const weather = createWeather(mode, false, true)
    const reduced = createWeather(mode, true, false)
    const field = weather.group.getObjectByName(mode) as Field
    const small = reduced.group.getObjectByName(mode) as Field
    const seeds = field.geometry.getAttribute('seed').array
    const compact = small.geometry.getAttribute('seed').array
    expect(small.geometry.instanceCount * 2).toBe(field.geometry.instanceCount)
    expect(seeds.subarray(0, compact.length)).toEqual(compact)
    for (const instant of [19.2, 19.2, 22, 0]) {
      weather.update(city, instant)
      expect(field.material.uniforms.seconds.value).toBe(instant)
      expect(field.geometry.getAttribute('seed').array).toBe(seeds)
    }
    const disposed = vi.fn()
    const resources = [field.geometry, field.material]
    for (const item of resources) item.addEventListener('dispose', disposed)
    weather.dispose()
    expect(disposed).toHaveBeenCalledTimes(resources.length)
    reduced.dispose()
  },
)

it('restores the shared asphalt after each storm and never disposes the road texture', () => {
  const roads = new T.Group()
  const map = new T.Texture()
  const original = new T.MeshBasicMaterial({ map })
  const mesh = new T.Mesh(new T.BufferGeometry(), original)
  mesh.name = 'asphalt'
  roads.add(mesh)
  const disposed = vi.fn()
  original.addEventListener('dispose', disposed)
  map.addEventListener('dispose', disposed)

  for (const mode of ['rain', 'snow', 'fog', 'clear', 'cloudy', 'rain'] as const) {
    const weather = createWeather(mode, true, true)
    const release = weather.shade(roads)
    if (mode === 'rain' || mode === 'snow') {
      expect(mesh.material).not.toBe(original)
      expect(mesh.material.map).toBe(map)
      const free = vi.fn()
      mesh.material.addEventListener('dispose', free)
      release?.()
      expect(free).toHaveBeenCalledTimes(1)
    } else expect(release).toBeUndefined()
    weather.dispose()
    expect(mesh.material).toBe(original)
    expect(disposed).not.toHaveBeenCalled()
  }
  mesh.geometry.dispose()
  map.dispose()
  original.dispose()
})
