// Each tsImport() creates its own module graph. Import the benchmark through
// a single entry so internal prompt symbols are identical to the engine's.
export { openStandby, compatible, revisionOf } from './dottieStandby'
export { chartReading } from '../packages/shared/src/index'
export { chartPrompt, evidenceSelection } from '../apps/gateway/src/dottie'
export {
  LocalRuntime,
  runnerEnv,
  completionText,
  installation,
  completionJob,
  nativeCompletionJob,
  modelStartup,
  candleFocus,
  classificationInstruction,
  fixedFocus,
} from '../apps/gateway/src/dottieRuntime'
