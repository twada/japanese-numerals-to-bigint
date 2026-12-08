// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  packageManager: 'npm',
  testRunner: 'tap',
  tap: {
    testFiles: ['src/__tests__/*test.mts'],
    nodeArgs: [
      '--experimental-strip-types',
      '--import',
      '@power-assert/node',
      '--test-reporter=tap',
      '-r',
      '{{hookFile}}',
      '{{testFile}}'
    ]
  },
  mutate: ['src/**/*.mts', '!src/__tests__/**'],
  // Tests run on type-stripped sources and never read tsconfig.json.
  // Keeping it out of the sandbox also skips Stryker's tsconfig rewriting,
  // which relies on the JavaScript API that TypeScript 7 no longer provides.
  ignorePatterns: ['dist', 'coverage', 'tsconfig.json'],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  // Fail when any mutant survives. Eliminate equivalent mutants by removing
  // the redundant code they reveal rather than lowering the threshold.
  thresholds: { high: 100, low: 90, break: 100 }
};
export default config;
