/**
 * japanese-numerals-to-bigint - Converts Japanese Numerals into bigint.
 *
 * https://github.com/twada/japanese-numerals-to-bigint
 *
 * Copyright (c) 2024 Takuto Wada
 * Licensed under the MIT license.
 */
const JAPANESE_NUMERAL_CHARS = {
  〇: 0n,
  一: 1n,
  二: 2n,
  三: 3n,
  四: 4n,
  五: 5n,
  六: 6n,
  七: 7n,
  八: 8n,
  九: 9n,
  // formal numerals (daiji) used in legal documents
  壱: 1n,
  弐: 2n,
  参: 3n
} as const;
type JapaneseNumeralChar = keyof typeof JAPANESE_NUMERAL_CHARS;
const formalNumeralChars: ReadonlySet<string> = new Set(['壱', '弐', '参']);
// type JapaneseNumerals = typeof JAPANESE_NUMERAL_CHARS[JapaneseNumeralChar];

const PLACES_IN_SUBSEQ = {
  十: 1n,
  百: 2n,
  千: 3n,
  // formal numerals (daiji) used in legal documents
  拾: 1n
} as const;
type PlaceInSubseqChar = keyof typeof PLACES_IN_SUBSEQ;
// type PlaceNumInSubseq = typeof PLACES_IN_SUBSEQ[PlaceCharInSubseq];
const placeInSubseqChars = new Set(Object.keys(PLACES_IN_SUBSEQ));
function isPlaceInSubseqChar(char: string): char is PlaceInSubseqChar {
  return placeInSubseqChars.has(char);
}

const POWERS_OF_MYRIAD = {
  万: 4n,
  億: 8n,
  兆: 12n,
  京: 16n,
  垓: 20n
} as const;
type MyriadChar = keyof typeof POWERS_OF_MYRIAD;
type PowerOfMyriad = 0n | (typeof POWERS_OF_MYRIAD)[MyriadChar];
const myriadChars = new Set(Object.keys(POWERS_OF_MYRIAD));
function isMyriadChar(char: string): char is MyriadChar {
  return myriadChars.has(char);
}

type ValidCharacter = JapaneseNumeralChar | PlaceInSubseqChar | MyriadChar;
type CharInSubseq = JapaneseNumeralChar | PlaceInSubseqChar;

const validCharacters = new Set(
  Object.keys(JAPANESE_NUMERAL_CHARS).concat(Object.keys(PLACES_IN_SUBSEQ)).concat(Object.keys(POWERS_OF_MYRIAD))
);

type SubSequenceAccumulator = {
  values: bigint[];
  currentBigints: bigint[];
  exponent: bigint;
  // null means the place of '一' (positional notation or ones place)
  lastPlace: PlaceInSubseqChar | null;
  usedPlaces: ReadonlySet<PlaceInSubseqChar>;
};

function reduceSubseqToBigints(acc: SubSequenceAccumulator): bigint[] {
  if (acc.lastPlace === null) {
    // positional notation or place of '一'
    if (acc.currentBigints.at(-1) === 0n) {
      throw new Error('Positional notation or place of "一" should not start with zero');
    }
    return acc.values.concat(acc.currentBigints);
  }
  const exponent: bigint = PLACES_IN_SUBSEQ[acc.lastPlace];
  // if seq starts with 十,百,千, treat them as 一十,一百,一千
  const seqForPlace =
    acc.currentBigints.length === 0 ? acc.currentBigints.concat(1n * 10n ** exponent) : acc.currentBigints;
  if (seqForPlace.length !== 1) {
    throw new Error('Each place (' + Object.keys(PLACES_IN_SUBSEQ).join(',') + ') should not have more than one digit');
  }
  if (seqForPlace[0] === 0n) {
    throw new Error('Each place (' + Object.keys(PLACES_IN_SUBSEQ).join(',') + ') should not start with zero');
  }
  return acc.values.concat(seqForPlace);
}

// subseq is in right-to-left order, so it starts with positional notation or the place of '一', up to the first place
function assertNoFormalNumeralsInPositionalNotation(subseq: CharInSubseq[]): void {
  const firstPlace = subseq.findIndex(isPlaceInSubseqChar);
  const digits = firstPlace === -1 ? subseq : subseq.slice(0, firstPlace);
  // a single digit is the place of '一', where formal numerals are valid like 弐拾参
  if (digits.length > 1 && digits.some((char) => formalNumeralChars.has(char))) {
    throw new Error(
      'Formal numerals (' + [...formalNumeralChars].join(',') + ') cannot be used in positional notation'
    );
  }
}

function subseqCharsToBigints(subseq: CharInSubseq[]): bigint[] {
  assertNoFormalNumeralsInPositionalNotation(subseq);
  return reduceSubseqToBigints(
    subseq.reduce(
      (prev: SubSequenceAccumulator, char: CharInSubseq): SubSequenceAccumulator => {
        if (isPlaceInSubseqChar(char)) {
          if (prev.usedPlaces.has(char)) {
            throw new Error(char + ' appears more than once in subsequence');
          }
          const exponent = PLACES_IN_SUBSEQ[char];
          if (prev.lastPlace === null) {
            // no place has appeared yet, so prev.exponent is the number of digits in positional notation
            if (prev.exponent > exponent) {
              throw new Error('Positional notation following ' + char + ' must be less than ' + 10n ** exponent);
            }
          } else if (PLACES_IN_SUBSEQ[prev.lastPlace] >= exponent) {
            // processing right-to-left, so each place must be greater than the previous one
            throw new Error('Wrong sequence of numerals');
          }
          return {
            values: reduceSubseqToBigints(prev),
            currentBigints: [],
            exponent,
            lastPlace: char,
            usedPlaces: new Set([...prev.usedPlaces, char])
          };
        }
        // 一 directly before a place, i.e. written as the digit of the place
        if (char === '一' && prev.currentBigints.length === 0) {
          // in some cases, the digit 1 is explicitly written like 壱百壱拾 for 110, as opposed to 百十 in common writing.
          if (prev.lastPlace === '十' || prev.lastPlace === '百') {
            throw new Error('"一百" and "一十" are invalid in common writing. 100 is just "百", and 10 is just "十"');
          }
          // in formal writing, where the digit 1 is explicitly written, 1 is written as 壱
          if (prev.lastPlace === '拾') {
            throw new Error(
              '"一拾" is invalid. In formal writing the digit 1 is written as "壱", so 10 is "壱拾" or just "拾"'
            );
          }
        }
        return {
          ...prev,
          currentBigints: prev.currentBigints.concat(JAPANESE_NUMERAL_CHARS[char] * 10n ** prev.exponent),
          exponent: prev.exponent + 1n
        };
      },
      { values: [], currentBigints: [], exponent: 0n, lastPlace: null, usedPlaces: new Set() }
    )
  );
}

type Accumulator = {
  values: bigint[];
  exponent: PowerOfMyriad;
  currentSubseqChars: CharInSubseq[];
};

const MYRIAD = 10000n;

// usesMyriad: whether the sequence contains any name of powers of myriad.
// If so, every group delimited by them must be less than 10000.
// Otherwise the sequence is a positional notation without such a limit.
function reduceAccToBigints(acc: Accumulator, usesMyriad: boolean): bigint[] {
  if (acc.exponent > 0n) {
    if (acc.currentSubseqChars.length === 0) {
      throw new Error(
        Object.keys(POWERS_OF_MYRIAD).join(',') +
          ' cannot be adjacent to each other or be the first character of the sequence'
      );
    }
    if (acc.currentSubseqChars.length === 1 && acc.currentSubseqChars[0] === '千') {
      throw new Error('if "千" directly precedes the name of powers of myriad, "一" is normally attached before "千"');
    }
  }
  const group = subseqCharsToBigints(acc.currentSubseqChars);
  if (usesMyriad && group.reduce((sum, n) => sum + n, 0n) >= MYRIAD) {
    throw new Error('Each group delimited by ' + Object.keys(POWERS_OF_MYRIAD).join(',') + ' must be less than 10000');
  }
  return acc.values.concat(group.map((n) => n * 10n ** acc.exponent));
}

function charsToBigints(chars: ValidCharacter[]): bigint[] {
  const acc = chars.reverse().reduce(
    (prev: Accumulator, char: ValidCharacter): Accumulator => {
      if (isMyriadChar(char)) {
        const values = reduceAccToBigints(prev, true);
        // processing right-to-left, so each name must be greater than the previous one
        if (POWERS_OF_MYRIAD[char] <= prev.exponent) {
          throw new Error(
            Object.keys(POWERS_OF_MYRIAD).join(',') + ' must appear in descending order without repetition'
          );
        }
        return {
          values,
          exponent: POWERS_OF_MYRIAD[char],
          currentSubseqChars: []
        };
      }
      return {
        ...prev,
        currentSubseqChars: prev.currentSubseqChars.concat([char])
      };
    },
    { values: [], exponent: 0n, currentSubseqChars: [] }
  );
  return reduceAccToBigints(acc, acc.exponent > 0n);
}

function charsToBigint(chars: ValidCharacter[]): bigint {
  if (chars.length === 1 && chars[0] === '〇') {
    // treat zero as special case
    return 0n;
  }

  return charsToBigints(chars).reduce((sum, num) => sum + num, 0n);
}

function toValidCharacters(chars: string[]): ValidCharacter[] {
  if (!chars.every((c) => validCharacters.has(c))) {
    throw new Error('Input contains invalid character. Allows only ' + Array.from(validCharacters.keys()).join(''));
  }
  return chars as ValidCharacter[];
}

function assertLength(japaneseNumerals: string): void {
  if (japaneseNumerals.length === 0) {
    throw new Error('japaneseNumerals is empty');
  }
  if (japaneseNumerals.length > 32) {
    throw new Error('length of japaneseNumerals is too long');
  }
}

/**
 * Converts Japanese Numerals into bigint.
 *
 * @param {string} japaneseNumerals string of Japanese Numerals
 * @returns {bigint} bigint represented by japaneseNumerals
 * @throws {TypeError} when `japaneseNumerals` is not a string
 * @throws {Error} when `japaneseNumerals` is invalid
 */
export function japaneseNumeralsToBigInt(japaneseNumerals: string): bigint {
  if (typeof japaneseNumerals !== 'string') {
    throw new TypeError('japaneseNumerals argument must be a string');
  }
  assertLength(japaneseNumerals);
  return charsToBigint(toValidCharacters(japaneseNumerals.split('')));
}
