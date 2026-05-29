// faceEmbedder: turns a normalized 160x160x3 RGB buffer into a 512-d FaceNet
// embedding using react-native-fast-tflite. The model file is bundled as an
// asset (see metro.config.js) and runs entirely on-device.

import {
  loadTensorflowModel,
  type TensorflowModel,
} from 'react-native-fast-tflite';

let modelPromise: Promise<TensorflowModel> | null = null;

/**
 * Lazily load (and cache) the FaceNet model. Pass `[]` for the default CPU
 * delegate, which is the most reliable across the iOS simulator and devices.
 * Swap in `['core-ml']` / `['metal']` for GPU acceleration once you've
 * confirmed your model is compatible.
 */
export function loadFaceNet(): Promise<TensorflowModel> {
  if (!modelPromise) {
    modelPromise = loadTensorflowModel(
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('../assets/models/facenet_512.tflite'),
      [],
    );
  }
  return modelPromise;
}

/** L2-normalize a vector so cosine similarity reduces to a dot product. */
export function l2normalize(v: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i] * v[i];
  const norm = Math.sqrt(sum) || 1;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / norm;
  return out;
}

/**
 * Run FaceNet on a normalized RGB buffer (length 160*160*3) and return the
 * L2-normalized 512-d embedding. Normalizing here means the clusterer can treat
 * cosine similarity as a plain dot product.
 */
export async function embedFace(rgb: Float32Array): Promise<Float32Array> {
  const model = await loadFaceNet();
  // fast-tflite v3 exchanges raw ArrayBuffers. `rgb` is freshly allocated in
  // cropToRgb, so its buffer is exactly the right length.
  const outputs = await model.run([rgb.buffer as ArrayBuffer]);
  return l2normalize(new Float32Array(outputs[0]));
}
