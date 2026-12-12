import * as sharpModule from 'sharp';

type Sharp = typeof sharpModule.default;

// The compiler here has no `esModuleInterop`, so `import sharp from 'sharp'`
// is compiled to `sharp_1.default(...)`, and sharp's CommonJS build exports the
// function itself with no `default`: the call throws. Take the function from
// wherever it is.
export const sharp: Sharp =
  (sharpModule as unknown as { default?: Sharp }).default ??
  (sharpModule as unknown as Sharp);
