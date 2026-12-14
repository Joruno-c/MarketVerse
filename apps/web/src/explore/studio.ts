import { create } from 'zustand'
import type { Weather } from '@marketverse/city-engine'

type Studio = {
  photo: boolean
  conditions: boolean
  weather: Weather
  paused: boolean
  patch: (update: Partial<Omit<Studio, 'patch'>>) => void
}
export const useStudio = create<Studio>((set) => ({
  photo: false,
  conditions: false,
  weather: 'clear',
  paused: false,
  patch: (update) => set(update),
}))
export const immersive = (s: Studio) => s.photo
