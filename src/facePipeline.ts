// facePipeline: orchestrates the whole on-device flow for a batch of photos.
//
// For each photo we:
//   1. normalize it to a bounded-size JPEG file (handles iOS `ph://` assets and
//      keeps the JS-side JPEG decode cheap) via react-native-image-resizer,
//   2. run ML Kit face detection, image labeling, and OCR on that file,
//   3. decode the normalized JPEG once, then for each face crop -> embed ->
//      cluster, writing a thumbnail for the cluster's representative.
//
// Because detection and cropping both run on the *same* normalized file, face
// boxes are already in the right coordinate space — no rescaling needed.
//
// Everything is local: no network, no API keys, no backend.

import FaceDetection from '@react-native-ml-kit/face-detection';
import ImageLabeling from '@react-native-ml-kit/image-labeling';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import ImageResizer from '@bam.tech/react-native-image-resizer';

import { decodeJpegFromUri, cropToRgbSync } from './cropToRgb';
import { embedFace } from './faceEmbedder';
import { FaceClusterer } from './faceClusterer';
import { writeFaceThumbnail } from './faceThumbnail';
import type { BoundingBox } from './types';

export interface PhotoInput {
  uri: string;
  width?: number;
  height?: number;
  filename?: string | null;
}

export interface DetectedFace {
  photoUri: string;
  box: BoundingBox;
  clusterId: number;
  thumbnailUri: string;
}

/** Object labels + OCR text gathered per photo, for tagging / search. */
export interface PhotoTags {
  uri: string;
  labels: string[];
  text: string;
}

/** A "person": one cluster of faces, shown as a card in the People tab. */
export interface PersonCluster {
  id: number;
  faceCount: number;
  representativeUri: string;
}

export interface PipelineResult {
  people: PersonCluster[];
  faces: DetectedFace[];
  tags: PhotoTags[];
}

export interface PipelineOptions {
  /** Cosine threshold for grouping faces (see FaceClusterer). */
  threshold?: number;
  /** Longest-side cap for the normalized working image. */
  maxSide?: number;
  /** Called after each photo so the UI can show progress. */
  onProgress?: (done: number, total: number) => void;
}

const DEFAULTS = { threshold: 0.6, maxSide: 1024 };

export async function processPhotos(
  photos: PhotoInput[],
  options: PipelineOptions = {},
): Promise<PipelineResult> {
  const threshold = options.threshold ?? DEFAULTS.threshold;
  const maxSide = options.maxSide ?? DEFAULTS.maxSide;

  const clusterer = new FaceClusterer(threshold);
  const faces: DetectedFace[] = [];
  const tags: PhotoTags[] = [];
  // First thumbnail seen for each cluster becomes its representative.
  const representative = new Map<number, string>();

  for (let p = 0; p < photos.length; p++) {
    const photo = photos[p];
    try {
      // 1. Normalize: ph:// or file:// -> a real file:// JPEG, capped in size.
      const resized = await ImageResizer.createResizedImage(
        photo.uri,
        maxSide,
        maxSide,
        'JPEG',
        90,
        0,
        undefined,
        false,
        { mode: 'contain', onlyScaleDown: true },
      );
      const workingUri = resized.uri;

      // 2. ML Kit passes (all on-device).
      const [detected, labels, ocr] = await Promise.all([
        FaceDetection.detect(workingUri, {
          performanceMode: 'accurate',
          minFaceSize: 0.1,
        }),
        ImageLabeling.label(workingUri).catch(() => []),
        TextRecognition.recognize(workingUri).catch(() => ({ text: '' })),
      ]);

      tags.push({
        uri: photo.uri,
        labels: labels.map((l) => l.text),
        text: ocr.text ?? '',
      });

      if (detected.length === 0) continue;

      // 3. Decode the working JPEG once, crop + embed + cluster each face.
      const image = await decodeJpegFromUri(workingUri);
      for (const face of detected) {
        const box: BoundingBox = {
          left: face.frame.left,
          top: face.frame.top,
          width: face.frame.width,
          height: face.frame.height,
        };
        const rgb = cropToRgbSync(image, box);
        const embedding = await embedFace(rgb);
        const { clusterId } = clusterer.add(embedding);

        const thumbnailUri = writeFaceThumbnail(image, box);
        if (!representative.has(clusterId)) {
          representative.set(clusterId, thumbnailUri);
        }
        faces.push({ photoUri: photo.uri, box, clusterId, thumbnailUri });
      }
    } catch (err) {
      // One bad photo shouldn't sink the whole scan — log and move on.
      console.warn('facePipeline: failed to process', photo.uri, err);
    } finally {
      options.onProgress?.(p + 1, photos.length);
    }
  }

  const people: PersonCluster[] = clusterer.getClusters().map((c) => ({
    id: c.id,
    faceCount: c.count,
    representativeUri: representative.get(c.id) ?? '',
  }));

  return { people, faces, tags };
}
