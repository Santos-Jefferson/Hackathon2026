// Shared types for the on-device photo-intelligence pipeline.
// Nothing here touches the network — these are plain data shapes.

/** A rectangle in image pixel coordinates (origin = top-left). */
export interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A decoded raster image: RGBA bytes, length === width * height * 4. */
export interface DecodedImage {
  width: number;
  height: number;
  data: Uint8Array;
}
