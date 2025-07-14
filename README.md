# japanese-numerals-to-bigint

Convert Japanese numerals (漢数字) into JavaScript BigInt values.

[![Code Style][style-image]][style-url]
[![License][license-image]][license-url]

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
japaneseNumeralsToBigInt('壱弐参');     // 123n
japaneseNumeralsToBigInt('拾壱');       // 11n

// Complex numbers
japaneseNumeralsToBigInt('九千七兆千九百九十二億五千四百七十四万九百九十一');
// 9007199254740991n (Number.MAX_SAFE_INTEGER)

japaneseNumeralsToBigInt('一垓'); // 100000000000000000000n
```

## Supported Characters

### Basic Numerals
- **Common**: 〇一二三四五六七八九
- **Formal (daiji)**: 壱弐参 (used in legal documents)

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

### Thousand (千) Rules
When 千 directly precedes myriad powers, 一 should be attached:
```javascript
// ❌ Invalid
japaneseNumeralsToBigInt('千万');   // Error

// ✅ Valid
japaneseNumeralsToBigInt('一千万'); // 10000000n
japaneseNumeralsToBigInt('千五百'); // 1500n (OK when not preceding myriad)
```

## Error Handling

The library performs comprehensive validation and throws descriptive errors for:

- Invalid characters
- Wrong sequence of numerals
- Duplicate place markers
- Invalid positional notation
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

# Run tests
npm test

# Run linting
npm run lint

# Build the project
npm run compile

# Full rebuild cycle
npm run rebuild
```

## License

Licensed under the [MIT](https://twada.mit-license.org) license.

## Author

[Takuto WADA](https://github.com/twada)

[style-url]: https://github.com/neostandard/neostandard
[style-image]: https://img.shields.io/badge/code_style-neostandard-brightgreen?style=flat

[license-url]: https://twada.mit-license.org
[license-image]: https://img.shields.io/badge/license-MIT-brightgreen.svg
