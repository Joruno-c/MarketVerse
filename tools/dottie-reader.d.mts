/** Hash an installed local file in a short-lived worker. The caller still verifies identity. */
export function digestOnWorker(
  file: string,
  signal: AbortSignal,
  blockKiB?: 64 | 256 | 1024 | 4096,
): Promise<string>
