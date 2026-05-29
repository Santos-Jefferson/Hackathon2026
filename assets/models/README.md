# Models

Drop the FaceNet model here as **`facenet_512.tflite`**.

- Input: `160 x 160 x 3` RGB, normalized `(pixel - 127.5) / 128`
- Output: `512`-d embedding

This file is **not committed** (it is large and varies by source). The app
references it via:

```ts
require('../assets/models/facenet_512.tflite')
```

Metro bundles it as an asset because `tflite` is registered in
`metro.config.js`. Until you add the file, the iOS/Android build will fail to
bundle with a "module not found" error pointing at this path.

The model is loaded and run on-device by `react-native-fast-tflite`. No part of
the pipeline makes a network request.
