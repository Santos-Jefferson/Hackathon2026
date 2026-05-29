// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Allow Metro to bundle the FaceNet `.tflite` model (and raw `.bin` weights)
// as static assets so they can be loaded via `require(...)` with
// react-native-fast-tflite. Everything stays on-device.
config.resolver.assetExts.push('tflite', 'bin');

module.exports = config;
