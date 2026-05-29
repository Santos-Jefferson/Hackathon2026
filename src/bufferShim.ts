// Minimal `Buffer` shim for React Native.
//
// jpeg-js's encoder returns `Buffer.from(byteout)` when running under a CommonJS
// loader (which Metro is), but React Native has no global `Buffer`. We only need
// `Buffer.from(arrayOfBytes)` to yield a typed array, so this tiny shim is
// enough — no `buffer` npm package required. Imported first in index.ts so it's
// in place before any encode() call.

declare const global: { Buffer?: unknown };

if (typeof global.Buffer === 'undefined') {
  global.Buffer = {
    from: (input: ArrayLike<number>): Uint8Array => Uint8Array.from(input),
  };
}

export {};
