export type InstallProgress = {
  stage: 'checking' | 'engine' | 'extracting' | 'model' | 'verifying' | 'done'
  downloaded: number
  total: number
}
export class SetupError extends Error {}
export function installerInfo(): { supported: boolean; total: number }
export function installDottie(options: {
  signal: AbortSignal
  onProgress: (value: InstallProgress) => void
}): Promise<void>
export function pendingBytes(home?: string): number
