# japanese-numerals-to-bigint

Convert Japanese numerals (漢数字) into JavaScript BigInt values.

[![Build Status][ci-image]][ci-url]
[![NPM version][npm-image]][npm-url]
[![License][license-image]][license-url]
![Supported Node Version](https://img.shields.io/node/v/japanese-numerals-to-bigint)

## Features

- Converts Japanese numerals to BigInt values for handling arbitrarily large numbers
- Supports both common and formal (daiji) numeral styles
- Handles positional notation and place value notation
- Comprehensive validation with detailed error messages
- Written in TypeScript with full type safety
- Zero dependencies
- Supports numbers up to 垓 (10^20)

## Installation

```bash
npm install japanese-numerals-to-bigint
```

Requires Node.js 22.12.0 or later. The package is ESM only, and ships its own TypeScript type declarations.

## Usage

```javascript
import { japaneseNumeralsToBigInt } from 'japanese-numerals-to-bigint';

// Basic numerals
japaneseNumeralsToBigInt('一二三');     // 123n
japaneseNumeralsToBigInt('九');        // 9n
japaneseNumeralsToBigInt('〇');        // 0n

// Place value notation
japaneseNumeralsToBigInt('二十三');     // 23n
japaneseNumeralsToBigInt('五百四十');   // 540n
japaneseNumeralsToBigInt('三千二百一'); // 3201n

// Myriad powers (万, 億, 兆, 京, 垓)
japaneseNumeralsToBigInt('一万');       // 10000n
japaneseNumeralsToBigInt('五億');       // 500000000n
japaneseNumeralsToBigInt('十兆');       // 10000000000000n

// Positional notation
japaneseNumeralsToBigInt('二〇一七');   // 2017n
japaneseNumeralsToBigInt('一六〇〇');   // 1600n

// Formal numerals (daiji)
japaneseNumeralsToBigInt('壱百弐拾参'); // 123n
japaneseNumeralsToBigInt('拾壱');       // 11n

// Complex numbers
japaneseNumeralsToBigInt('九千七兆千九百九十二億五千四百七十四万九百九十一');
// 9007199254740991n (Number.MAX_SAFE_INTEGER)

japaneseNumeralsToBigInt('一垓'); // 100000000000000000000n
```

## Supported Characters

### Basic Numerals
- **Common**: 〇一二三四五六七八九
- **Formal (daiji)**: 壱弐参 (used in legal documents, with place values)

### Place Values
- **十** (10¹) - ten
- **百** (10²) - hundred
- **千** (10³) - thousand
- **拾** (formal ten, used in legal documents)

### Powers of Myriad
- **万** (10⁴) - ten thousand
- **億** (10⁸) - hundred million
- **兆** (10¹²) - trillion
- **京** (10¹⁶) - ten quadrillion
- **垓** (10²⁰) - hundred quintillion

## Notation Rules

### Place Value Notation
When 十, 百, or 千 appear at the beginning, they are treated as 一十, 一百, 一千:
```javascript
japaneseNumeralsToBigInt('十');     // 10n (treated as 一十)
japaneseNumeralsToBigInt('百五');   // 105n (treated as 一百五)
japaneseNumeralsToBigInt('千二');   // 1002n (treated as 一千二)
```

### Common vs Formal Writing
In common writing, explicit 一 before 十 and 百 is invalid:
```javascript
// ❌ Invalid in common writing
japaneseNumeralsToBigInt('一十');   // Error
japaneseNumeralsToBigInt('一百');   // Error

// ✅ Valid formal (daiji) writing
japaneseNumeralsToBigInt('壱拾');   // 10n
japaneseNumeralsToBigInt('壱百');   // 100n
```

Since the explicit digit 1 belongs to formal writing, where it is written as 壱, 一 is invalid before 拾 as well:
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('一拾');   // Error (write 壱拾 or 拾 instead)
```

### Places (十, 百, 千) Rules
十, 百 and 千 must appear in descending order, each at most once (十 and 拾 are the same place).
Positional notation can follow them, but must be less than the place it follows:
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('十百千');       // Error (ascending order)
japaneseNumeralsToBigInt('三十拾');       // Error (repeated place of ten)
japaneseNumeralsToBigInt('二千一二三四'); // Error (write 三千二三四 instead)
japaneseNumeralsToBigInt('二十一五');     // Error (write 三十五 instead)

// ✅ Valid
japaneseNumeralsToBigInt('五千八〇〇');   // 5800n
japaneseNumeralsToBigInt('二千九九九');   // 2999n
```

### Formal Numerals (壱, 弐, 参) Rules
Formal numerals are written with place values, and cannot be used in positional notation:
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('壱弐参');     // Error (write 壱百弐拾参 or 一二三 instead)
japaneseNumeralsToBigInt('弐〇壱七');   // Error (write 二〇一七 instead)
japaneseNumeralsToBigInt('壱〇万');     // Error (write 壱拾万 or 一〇万 instead)

// ✅ Valid
japaneseNumeralsToBigInt('弐拾参');     // 23n (参 is in the place of one)
japaneseNumeralsToBigInt('壱万');       // 10000n
japaneseNumeralsToBigInt('弐千八〇〇'); // 2800n (弐 is the digit of 千)
```

### Thousand (千) Rules
When 千 directly precedes myriad powers, 一 should be attached:
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('千万');   // Error

// ✅ Valid
japaneseNumeralsToBigInt('一千万'); // 10000000n
japaneseNumeralsToBigInt('千五百'); // 1500n (OK when not preceding myriad)
```

### Powers of Myriad (万, 億, 兆, 京, 垓) Rules
Powers of myriad must appear in descending order, each at most once.
Once any of them is used, each group delimited by them must be less than 10000 (一万):
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('二万一万');       // Error (repeated 万)
japaneseNumeralsToBigInt('一万一億');       // Error (ascending order)
japaneseNumeralsToBigInt('五万一〇〇〇〇'); // Error (write 六万 instead)
japaneseNumeralsToBigInt('一〇〇〇〇万');   // Error (write 一億 instead)
japaneseNumeralsToBigInt('二億七〇〇〇〇'); // Error (write 二億七万 instead)

// ✅ Valid
japaneseNumeralsToBigInt('九九九九万九九九九'); // 99999999n
japaneseNumeralsToBigInt('一億九九九九');       // 100009999n

// Positional notation without powers of myriad has no such limit
japaneseNumeralsToBigInt('一〇〇〇〇〇〇〇〇'); // 100000000n
```

## Error Handling

The library performs comprehensive validation and throws descriptive errors for:

- Invalid characters
- Wrong sequence of numerals
- Duplicate place markers
- Positional notation reaching the place it follows
- Powers of myriad out of descending order or repeated
- Groups delimited by powers of myriad of 10000 or more
- Invalid positional notation
- Formal numerals in positional notation
- Numbers starting with zero in inappropriate contexts
- Empty or overly long input strings

```javascript
// Throws Error: Input contains invalid character
japaneseNumeralsToBigInt('第百十六回');

// Throws Error: Wrong sequence of numerals
japaneseNumeralsToBigInt('十百千');

// Throws Error: 十 appears more than once in subsequence
japaneseNumeralsToBigInt('十十');
```

## API

### `japaneseNumeralsToBigInt(japaneseNumerals: string): bigint`

Converts a string of Japanese numerals to a BigInt value.

**Parameters:**
- `japaneseNumerals` (string): String containing Japanese numeral characters

**Returns:**
- `bigint`: The numeric value as a BigInt

**Throws:**
- `TypeError`: When input is not a string
- `Error`: When input contains invalid characters or sequences

## Development

```bash
# Install dependencies
npm install

# Run lint and tests, including property-based tests (with 100% coverage thresholds)
npm test

# Run mutation testing
npm run test:mutation

# Check the formal specification (spec/japaneseNumerals.qnt, written in Quint)
npm run test:spec

# Check that the implementation conforms to the formal specification
npm run test:conformance

# Print what the formal specification accepts and rejects among short notations, for review
npm run review:spec

# Run linting
npm run lint

# Build the project
npm run compile

# Full rebuild cycle
npm run rebuild
```

## Security

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Licensed under the [MIT](https://twada.mit-license.org) license.

## Author

[Takuto WADA](https://github.com/twada)

[ci-image]: https://github.com/twada/japanese-numerals-to-bigint/actions/workflows/node.js.yml/badge.svg
[ci-url]: https://github.com/twada/japanese-numerals-to-bigint/actions/workflows/node.js.yml
[npm-image]: https://img.shields.io/npm/v/japanese-numerals-to-bigint.svg
[npm-url]: https://www.npmjs.com/package/japanese-numerals-to-bigint
[license-url]: https://twada.mit-license.org
[license-image]: https://img.shields.io/badge/license-MIT-brightgreen.svg
