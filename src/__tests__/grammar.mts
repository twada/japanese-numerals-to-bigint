// A grammar of the notations accepted by `japaneseNumeralsToBigInt`, written as a regular expression.
//
// The accepted notations form a regular language: every rule is about the order of characters
// and the number of digits. So a regular expression can tell, for any string, whether it is
// accepted, independently of the implementation, and fast-check can generate notations from it.
//
// It says nothing about the number a notation denotes. That is specified in spec/japaneseNumerals.qnt,
// whose rules name their sources; this grammar restates the same rules about acceptance.

const COMMON_NON_ZERO = '[一二三四五六七八九]';
const COMMON = '[〇一二三四五六七八九]';
// formal numerals (daiji) are valid as a single digit, but not in positional notation
const NON_ZERO = '[一二三四五六七八九壱弐参]';
// the digit 1 before 十, 拾 and 百 is written only in formal writing, where it is 壱
const NON_ZERO_EXCEPT_COMMON_ONE = '[二三四五六七八九壱弐参]';
const MYRIAD_NAMES = ['垓', '京', '兆', '億', '万'];

const optional = (pattern: string): string => `(?:${pattern})?`;
const oneOf = (...patterns: string[]): string => `(?:${patterns.join('|')})`;

// A single digit (the place of one), or positional notation of up to `digits` digits not starting with 〇
function positional(digits: number): string {
  return digits === 1 ? NON_ZERO : oneOf(NON_ZERO, `${COMMON_NON_ZERO}${COMMON}{1,${digits - 1}}`);
}
const UNLIMITED_POSITIONAL = oneOf(NON_ZERO, `${COMMON_NON_ZERO}${COMMON}+`);

// Places with their digits: 千 and 一千 are both valid, while 一百 and 一十 are not
const THOUSANDS = `${optional(NON_ZERO)}千`;
const THOUSANDS_WITH_DIGIT = `${NON_ZERO}千`;
const HUNDREDS = `${optional(NON_ZERO_EXCEPT_COMMON_ONE)}百`;
const TENS = `${optional(NON_ZERO_EXCEPT_COMMON_ONE)}[十拾]`;

// Places appear in descending order, each at most once, and positional notation following them
// must be less than the lowest place: one alternative for each lowest place
const GROUP_DOWN_TO_TENS = `${optional(THOUSANDS)}${optional(HUNDREDS)}${TENS}${optional(positional(1))}`;
const GROUP_DOWN_TO_HUNDREDS = `${optional(THOUSANDS)}${HUNDREDS}${optional(positional(2))}`;
const GROUP_WITH_PLACES = oneOf(GROUP_DOWN_TO_TENS, GROUP_DOWN_TO_HUNDREDS, `${THOUSANDS}${optional(positional(3))}`);

// A group delimited by names of powers of myriad is less than 10000
const GROUP_IN_MYRIADS = oneOf(GROUP_WITH_PLACES, positional(4));
// 千 alone is written as 一千 before a name of powers of myriad (一千万, not 千万)
const GROUP_BEFORE_MYRIAD = oneOf(
  GROUP_DOWN_TO_TENS,
  GROUP_DOWN_TO_HUNDREDS,
  `${THOUSANDS_WITH_DIGIT}${optional(positional(3))}`,
  `千${positional(3)}`,
  positional(4)
);

// Names of powers of myriad appear in descending order without repetition, each after a group:
// one alternative for each name that comes first
const MYRIADS = oneOf(
  ...MYRIAD_NAMES.map(
    (first, i) =>
      `${GROUP_BEFORE_MYRIAD}${first}` +
      MYRIAD_NAMES.slice(i + 1)
        .map((name) => optional(`${GROUP_BEFORE_MYRIAD}${name}`))
        .join('')
  )
);

export const MAX_LENGTH = 32;

/** Notations of any length. The limit of length is not part of the grammar. */
export const NOTATION = new RegExp(
  `^${oneOf('〇', UNLIMITED_POSITIONAL, GROUP_WITH_PLACES, `${MYRIADS}${optional(GROUP_IN_MYRIADS)}`)}$`
);

export function isAccepted(input: string): boolean {
  return input.length <= MAX_LENGTH && NOTATION.test(input);
}
