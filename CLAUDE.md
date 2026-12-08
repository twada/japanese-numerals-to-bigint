# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

### Development Workflow
- `npm run rebuild` - Full rebuild cycle: clean, lint, compile, and test dist files
- `npm run clean` - Remove the dist directory
- `npm run compile` - Compile TypeScript to JavaScript (outputs to dist/)
- `npm run lint` - Run oxlint and check formatting with oxfmt on source files
- `npm run lint:fix` - Run oxlint with auto-fix and format source files with oxfmt
- `npm run test` - Run lint and unit tests with coverage thresholds (fast development cycle)
- `npm run test:unit` - Run tests directly on TypeScript source files
- `npm run test:coverage` - Run unit tests with Node.js built-in coverage; fails if line, branch or function coverage of `src` is below 100%
- `npm run test:dist` - Run tests on compiled JavaScript in dist/
- `npm run test:mutation` - Run mutation testing with StrykerJS; fails if any mutant survives (HTML report in `reports/mutation/`)

### Testing Commands
- Unit tests run directly on `.mts` files using `--experimental-strip-types`
- Tests consist of example-based tests (`src/__tests__/test.mts`) and property-based tests with fast-check (`src/__tests__/property.test.mts`)
  - Property-based tests generate notations from the rules in README (round-trip of positional and place value notation, decomposition of "x 万 y", the error contract) and complement example tests, which cover rejection rules
  - When a property fails, fast-check prints the shrunk counterexample and the seed; add the counterexample as an example-based test when fixing it
- Dist tests run on compiled `.mjs` files for production validation
- Use `npm run test:unit` for faster development iterations
- Use `npm run test:dist` to verify compiled output works correctly
- Coverage thresholds are 100% for lines, branches and functions. Keep them at 100%: add tests for new code rather than lowering thresholds or adding coverage-ignore comments
- Mutation testing (`stryker.config.mjs`) uses the tap runner on type-stripped sources and breaks below a 100% mutation score
  - For a surviving mutant, first add or strengthen a test (e.g. assert error messages, not just error types; test boundary values)
  - If no test can kill it (an equivalent mutant), treat it as a sign of redundant code and simplify the implementation rather than suppressing the mutant

## Architecture

This is a TypeScript library that converts Japanese numerals (漢数字) to JavaScript BigInt values.

### Core Algorithm Structure

The conversion operates through a multi-phase parsing approach:

1. **Character Validation**: Input is validated against supported character sets
2. **Reverse Processing**: Characters are processed right-to-left to handle place values correctly
3. **Myriad Grouping**: Numbers are grouped by powers of myriad (万=10^4, 億=10^8, etc.)
4. **Subsequence Conversion**: Each group is converted using place values (十=10, 百=100, 千=1000)
5. **Final Accumulation**: All groups are combined with proper multipliers

### Key Implementation Details

- **Character Sets**: Three distinct character types with separate validation functions
  - Basic numerals (JAPANESE_NUMERAL_CHARS): 〇-九, plus formal variants 壱,弐,参
  - Place markers (PLACES_IN_SUBSEQ): 十,百,千,拾 for powers 10^1, 10^2, 10^3
  - Myriad powers (POWERS_OF_MYRIAD): 万,億,兆,京,垓 for 10^4, 10^8, 10^12, 10^16, 10^20

- **State Management**: Uses accumulator patterns with explicit type definitions
  - `SubSequenceAccumulator` for processing within myriad groups
  - `Accumulator` for managing overall conversion state

- **Error Handling**: Comprehensive validation including:
  - Character sequence validation
  - Duplicate place marker detection
  - Powers of myriad must appear in descending order without repetition, and once used, each group delimited by them must be less than 10000
  - Positional notation rules
  - Special cases for formal vs. common writing styles

### TypeScript Configuration

- Uses strict TypeScript with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`
- Targets `esnext` with `NodeNext` module resolution
- Source files use `.mts` extension, compiled to `.mjs`
- Declaration files and source maps generated in dist/

### Code Quality Tools

- oxlint (`.oxlintrc.json`, rules ported from neostandard) and oxfmt (`.oxfmtrc.json`) for TypeScript files
- Power-assert for test assertions with Node.js built-in test runner
- fast-check for property-based testing
- Node.js built-in test coverage and StrykerJS mutation testing
- Strict type checking with comprehensive compiler options

## Rules

- Always run `npm run lint` after making code changes
- Frequently run type checking with `npm run compile`
- If type errors are difficult to resolve, stop work and consult before resorting to `any` type
- Prefer small commits. Follow "Conventional Commits" rules and commit by type
  - Separate commits for documentation additions, test additions, implementation additions, and refactoring
- Only edit the Unreleased section in CHANGELOG.md (do not edit released version sections)
- Since this is an OSS project, write code comments and commit messages in English
- When both Japanese and English versions of files exist, only commit the English version files to git
