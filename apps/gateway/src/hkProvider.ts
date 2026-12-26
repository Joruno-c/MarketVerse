import { HkLive, hkPilotListings, type HkTransport } from '@marketverse/market-engine/server'
import { createFutuTransport } from './futu'

export interface HkProviderOptions {
  hkLiveEnabled?: boolean
  hkOpenD?: boolean
  hkLiveKey?: string
  hkVendor?: 'tushare' | 'eodhd'
}

export function hkOpenDAllowed(options: HkProviderOptions) {
  return (
    options.hkLiveEnabled === true &&
    options.hkOpenD === true &&
    options.hkVendor !== 'eodhd' &&
    !options.hkLiveKey
  )
}

// Shared by the gateway and both diagnostics. Constructing this object never
// opens a socket. The five-counter ceiling is not a claim of user entitlement.
export function createHkProvider(
  options: HkProviderOptions,
  transport: () => HkTransport = createFutuTransport,
) {
  if (!hkOpenDAllowed(options)) return
  return { complete: false, quota: hkPilotListings.length, stream: new HkLive(transport()) }
}
