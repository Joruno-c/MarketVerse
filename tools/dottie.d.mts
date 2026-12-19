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
export const selectedModel: Readonly<{
  name: string
  bytes: number
  sha: string
  url: string
  label: 'Qwen3 0.6B · Q8_0' | 'Qwen3 4B · Q4_K_M' | 'Qwen3 8B · Q4_K_M'
}>
export function modelFor(
  platform: string,
  memory: number,
  home?: string,
  arch?: string,
): typeof selectedModel
