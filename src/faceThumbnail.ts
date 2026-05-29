// faceThumbnail: write a small JPEG of a cropped face to the app cache so the
// People tab has a real image to show as a cluster's representative. Encoding
// happens in JS (jpeg-js) and the file lives in the on-device cache directory.

import { File, Paths } from 'expo-file-system';
import { encode } from 'jpeg-js';
import { cropToRgbaSync } from './cropToRgb';
import type { BoundingBox, DecodedImage } from './types';

let counter = 0;

/**
 * Crop `box` out of an already-decoded image, encode it as a `size`x`size`
 * JPEG, and write it to the cache directory. Returns the `file://` URI.
 */
export function writeFaceThumbnail(
  image: DecodedImage,
  box: BoundingBox,
  size: number = 128,
): string {
  const rgba = cropToRgbaSync(image, box, size);
  const jpeg = encode({ data: rgba.data, width: size, height: size }, 80);

  const file = new File(Paths.cache, `face_${Date.now()}_${counter++}.jpg`);
  file.create({ overwrite: true });
  // jpeg-js returns a Buffer-like; wrap to guarantee a plain Uint8Array.
  file.write(new Uint8Array(jpeg.data));
  return file.uri;
}
