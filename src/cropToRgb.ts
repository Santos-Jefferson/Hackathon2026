// cropToRgb: the bridge between a photo on disk and the FaceNet input tensor.
//
// Given a JPEG URI + a face bounding box (in that image's pixel space), it:
//   1. reads the raw JPEG bytes (expo-file-system, fully on-device),
//   2. decodes them to an RGBA pixel buffer (jpeg-js),
//   3. crops the box and bilinearly resamples it to `size` x `size`,
//   4. returns a normalized RGB Float32Array laid out as [H, W, C] (NHWC,
//      what FaceNet's tflite graph expects: shape [1, 160, 160, 3]).
//
// Normalization matches the FaceNet convention: (pixel - 127.5) / 128.
//
// The decode step is the expensive part, so callers that crop several faces
// out of the same photo should decode once with `decodeJpegFromUri` and call
// the synchronous `cropToRgbSync` / `cropToRgbaSync` helpers per face.

import { File } from 'expo-file-system';
import { decode } from 'jpeg-js';
import type { BoundingBox, DecodedImage } from './types';

/** FaceNet (facenet_512.tflite) expects 160x160 RGB input. */
export const FACENET_INPUT_SIZE = 160;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Read a JPEG file and decode it to an RGBA pixel buffer. */
export async function decodeJpegFromUri(uri: string): Promise<DecodedImage> {
  const bytes = await new File(uri).bytes();
  const { width, height, data } = decode(bytes, {
    useTArray: true, // return a Uint8Array rather than a Node Buffer
    formatAsRGBA: true, // 4 channels per pixel
  });
  return { width, height, data: data as Uint8Array };
}

/**
 * Sample `size`x`size` pixels out of `box` using bilinear interpolation and
 * invoke `write(outIndex, r, g, b)` for each output pixel. Shared core used by
 * both the normalized-float and RGBA-thumbnail paths.
 */
function resampleBox(
  image: DecodedImage,
  box: BoundingBox,
  size: number,
  write: (i: number, r: number, g: number, b: number) => void,
): void {
  const { width: iw, height: ih, data } = image;

  // Clamp the requested box into the image so a slightly out-of-bounds face
  // frame (common at photo edges) never reads garbage memory.
  const bx = clamp(box.left, 0, iw - 1);
  const by = clamp(box.top, 0, ih - 1);
  const bw = clamp(box.width, 1, iw - bx);
  const bh = clamp(box.height, 1, ih - by);

  let i = 0;
  for (let oy = 0; oy < size; oy++) {
    // Map the center of output row oy back into source space.
    const sy = by + ((oy + 0.5) / size) * bh - 0.5;
    const y0 = Math.floor(sy);
    const wy = sy - y0;
    const y0c = clamp(y0, 0, ih - 1);
    const y1c = clamp(y0 + 1, 0, ih - 1);

    for (let ox = 0; ox < size; ox++) {
      const sx = bx + ((ox + 0.5) / size) * bw - 0.5;
      const x0 = Math.floor(sx);
      const wx = sx - x0;
      const x0c = clamp(x0, 0, iw - 1);
      const x1c = clamp(x0 + 1, 0, iw - 1);

      const i00 = (y0c * iw + x0c) * 4;
      const i01 = (y0c * iw + x1c) * 4;
      const i10 = (y1c * iw + x0c) * 4;
      const i11 = (y1c * iw + x1c) * 4;

      // Bilinear blend per channel.
      const r =
        (data[i00] * (1 - wx) + data[i01] * wx) * (1 - wy) +
        (data[i10] * (1 - wx) + data[i11] * wx) * wy;
      const g =
        (data[i00 + 1] * (1 - wx) + data[i01 + 1] * wx) * (1 - wy) +
        (data[i10 + 1] * (1 - wx) + data[i11 + 1] * wx) * wy;
      const b =
        (data[i00 + 2] * (1 - wx) + data[i01 + 2] * wx) * (1 - wy) +
        (data[i10 + 2] * (1 - wx) + data[i11 + 2] * wx) * wy;

      write(i++, r, g, b);
    }
  }
}

/**
 * Crop + resize a face out of an already-decoded image into a normalized RGB
 * tensor buffer suitable for FaceNet. Synchronous so you can loop over many
 * faces from one decode.
 */
export function cropToRgbSync(
  image: DecodedImage,
  box: BoundingBox,
  size: number = FACENET_INPUT_SIZE,
): Float32Array {
  const out = new Float32Array(size * size * 3);
  resampleBox(image, box, size, (i, r, g, b) => {
    const o = i * 3;
    out[o] = (r - 127.5) / 128;
    out[o + 1] = (g - 127.5) / 128;
    out[o + 2] = (b - 127.5) / 128;
  });
  return out;
}

/**
 * Crop + resize a face into an RGBA byte buffer (alpha = 255). Used to build a
 * small JPEG thumbnail for the People tab — no normalization.
 */
export function cropToRgbaSync(
  image: DecodedImage,
  box: BoundingBox,
  size: number,
): DecodedImage {
  const data = new Uint8Array(size * size * 4);
  resampleBox(image, box, size, (i, r, g, b) => {
    const o = i * 4;
    data[o] = Math.round(r);
    data[o + 1] = Math.round(g);
    data[o + 2] = Math.round(b);
    data[o + 3] = 255;
  });
  return { width: size, height: size, data };
}

/**
 * One-shot convenience: read + decode a JPEG and crop a single face to the
 * normalized FaceNet input buffer. Prefer the decode-once path when a photo
 * contains multiple faces.
 */
export async function cropToRgb(
  uri: string,
  box: BoundingBox,
  size: number = FACENET_INPUT_SIZE,
): Promise<Float32Array> {
  const image = await decodeJpegFromUri(uri);
  return cropToRgbSync(image, box, size);
}
