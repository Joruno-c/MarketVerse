// Each tsImport() creates its own module graph. Import the benchmark through
// a single entry so internal prompt symbols are identical to the engine's.
export { chartReading } from '../packages/shared/src/index'
export { chartPrompt, evidenceSelection } from '../apps/gateway/src/dottie'
export {
  LocalRuntime,
  completionJob,
  nativeCompletionJob,
  modelStartup,
  candleFocus,
  fixedFocus,
} from '../apps/gateway/src/dottieRuntime'
