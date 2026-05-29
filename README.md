# Photo Intelligence (on-device, zero server calls)

A React Native / Expo hackathon MVP that analyzes your photo library entirely
**on-device**: face detection, FaceNet embeddings, online face clustering, plus
object labels and OCR. No network calls, no API keys, no backend.

## How it works

```
camera roll  →  normalize (image-resizer)  →  ML Kit (faces + labels + OCR)
                                          →  decode JPEG (jpeg-js)
                                          →  cropToRgb  →  FaceNet (fast-tflite)
                                          →  online cosine clustering  →  People tab
```

| File | Role |
| --- | --- |
| `src/cropToRgb.ts` | Crop a face box, resize to 160×160, normalize `(px-127.5)/128` → `Float32Array` |
| `src/faceEmbedder.ts` | Run `facenet_512.tflite` → L2-normalized 512-d embedding |
| `src/faceClusterer.ts` | Single-pass cosine clustering to group "same person" |
| `src/facePipeline.ts` | Orchestrates the per-photo flow |
| `src/faceThumbnail.ts` | Writes a cropped-face JPEG to cache for the People tab |
| `src/PeopleTab.tsx` | Grid of person cards (representative face + photo count) |
| `src/usePhotoPermission.ts` | Cross-platform photo-library permission flow |
| `App.tsx` | Permission → load photos → run pipeline → render People |

## Setup

1. Install JS deps:
   ```bash
   npm install
   ```
2. **Add the model.** Drop your FaceNet model at
   `assets/models/facenet_512.tflite` (160×160×3 input, 512-d output). It is
   git-ignored and required to build — see `assets/models/README.md`.

## Run on iOS (requires macOS + Xcode)

These native modules don't run in Expo Go, so use a development build:

```bash
npx expo prebuild --platform ios   # generates the ios/ project
npx expo run:ios                    # build + launch on simulator or device
```

For a physical device, set your Apple team in Xcode (`ios/*.xcworkspace`) and
run from there or with `npx expo run:ios --device`.

> The iOS simulator has no real photos — add a few faces via the simulator's
> Photos app (drag images onto it) before tapping **Scan library**.

## Notes / knobs

- Clustering threshold lives in `facePipeline` (`threshold`, default `0.6`).
  Raise to split people apart, lower to merge.
- Demo scans the `40` most recent photos (`PHOTO_LIMIT` in `App.tsx`).
- FaceNet runs on the CPU delegate by default (`[]` in `faceEmbedder.ts`); try
  `['core-ml']` for GPU once you confirm model compatibility.
- `expo-doctor` flags the ML Kit / fast-tflite packages as "untested on New
  Architecture" — advisory only; they work in this setup.

Everything stays on the device.
