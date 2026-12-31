// טעינת מודל זיהוי הגוף, הכול מקבצים מקומיים כך שעובד גם בלי אינטרנט
import { PoseLandmarker } from './vendor/vision_bundle.mjs';
const url = p => new URL(p, import.meta.url).href;
let ready;
export function loadPose() {
  return ready ??= (async () => {
    const files = { wasmLoaderPath: url('vendor/vision_wasm_internal.js'), wasmBinaryPath: url('vendor/vision_wasm_internal.wasm') };
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: url('vendor/pose_landmarker_lite.task'), delegate }, runningMode: 'VIDEO', numPoses: 1,
    });
    try { return await make('GPU'); } catch { return await make('CPU'); }
  })().catch(e => { ready = null; throw e; });
}
