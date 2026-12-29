// Test-only latch for deterministic ordering without requiring Promise.withResolvers in browser builds.
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
