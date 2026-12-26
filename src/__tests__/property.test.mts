import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import * as fc from 'fast-check';
import { japaneseNumeralsToBigInt } from '../index.mts';
import { NOTATION, MAX_LENGTH, isAccepted } from './grammar.mts';

const COMMON_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
// formal numerals (daiji) exist only for 1, 2 and 3
const FORMAL_DIGITS = ['〇', '壱', '弐', '参', '四', '五', '六', '七', '八', '九'] as const;
const MYRIADS = ['', '万', '億', '兆', '京', '垓'] as const;
const VALID_CHARS = '〇一二三四五六七八九壱弐参十百千拾万億兆京垓'.split('');

type Notation = { text: string; value: bigint };

function digitChar(digit: number, formal: boolean): string {
  const char = (formal ? FORMAL_DIGITS : COMMON_DIGITS)[digit];
  assert(char !== undefined);
  return char;
}

// Formal numerals cannot be used in positional notation,
// so `formal` takes effect only on a single digit, which is the place of one
function positional(value: bigint, formal: boolean): string {
  const digits = value.toString().split('');
  return digits.map((d) => digitChar(Number(d), formal && digits.length === 1)).join('');
}

// How each of 千, 百, 十 is written when its digit is non-zero
type PlaceSpec = {
  digit: number;
  // use 壱,弐,参 instead of 一,二,三
  formal: boolean;
  // write the digit 1 explicitly (一千, 壱百, 壱拾) instead of omitting it (千, 百, 十)
  explicitOne: boolean;
};

type GroupSpec = {
  places: [thousands: PlaceSpec, hundreds: PlaceSpec, tens: PlaceSpec];
  ones: number;
  // use 拾 instead of 十
  formalTen: boolean;
  // number of places (千,百,十 from the top) written in place value notation;
  // the rest of the group is written in positional notation (e.g. 五千八〇〇)
  placesBeforePositional: number;
  // use 壱,弐,参 in the place of one
  formalOnes: boolean;
};

// bias towards 0 and 1, which are the edge cases of place value notation
const digitArb = fc.oneof(fc.constant(0), fc.constant(1), fc.integer({ min: 0, max: 9 }));

const placeSpecArb: fc.Arbitrary<PlaceSpec> = fc.record({
  digit: digitArb,
  formal: fc.boolean(),
  explicitOne: fc.boolean()
});

const groupSpecArb: fc.Arbitrary<GroupSpec> = fc.record({
  places: fc.tuple(placeSpecArb, placeSpecArb, placeSpecArb),
  ones: digitArb,
  formalTen: fc.boolean(),
  // mostly pure place value notation, sometimes switching to positional notation
  placesBeforePositional: fc.oneof(
    { weight: 3, arbitrary: fc.constant(3) },
    { weight: 1, arbitrary: fc.integer({ min: 0, max: 2 }) }
  ),
  formalOnes: fc.boolean()
});

function groupValue(spec: GroupSpec): bigint {
  const [thousands, hundreds, tens] = spec.places;
  return BigInt(thousands.digit * 1000 + hundreds.digit * 100 + tens.digit * 10 + spec.ones);
}

function renderGroup(spec: GroupSpec, followedByMyriad: boolean): string {
  const placeChars = ['千', '百', spec.formalTen ? '拾' : '十'];
  let text = '';
  let rest = groupValue(spec);
  for (const [i, place] of spec.places.entries()) {
    if (i >= spec.placesBeforePositional) {
      break;
    }
    if (place.digit === 0) {
      continue;
    }
    rest -= BigInt(place.digit) * 10n ** BigInt(3 - i);
    if (place.digit !== 1) {
      text += digitChar(place.digit, place.formal);
    } else if (place.explicitOne) {
      // "一百" and "一十" are invalid in common writing, so only 千 accepts 一
      text += i === 0 && !place.formal ? '一' : '壱';
    }
    text += placeChars[i];
  }
  if (rest > 0n) {
    text += positional(rest, spec.formalOnes);
  }
  // if "千" directly precedes the name of powers of myriad, "一" is attached before "千"
  return text === '千' && followedByMyriad ? '一千' : text;
}

// groups[i] is the coefficient of 10000^i (undefined means zero)
function renderPlaceValueNotation(groups: readonly (GroupSpec | undefined)[]): Notation {
  let text = '';
  let value = 0n;
  for (const [i, group] of groups.entries()) {
    if (group === undefined || groupValue(group) === 0n) {
      continue;
    }
    const myriad = MYRIADS[i];
    assert(myriad !== undefined);
    text = renderGroup(group, myriad !== '') + myriad + text;
    value += groupValue(group) * 10000n ** BigInt(i);
  }
  return value === 0n ? { text: '〇', value } : { text, value };
}

const charArb = fc.oneof(
  { weight: 20, arbitrary: fc.constantFrom(...VALID_CHARS) },
  { weight: 1, arbitrary: fc.string({ minLength: 1, maxLength: 1 }) }
);
const inputArb = fc.string({ unit: charArb, maxLength: MAX_LENGTH + 2 });

function tryConvert(input: string): bigint | undefined {
  try {
    return japaneseNumeralsToBigInt(input);
  } catch {
    return undefined;
  }
}

const KNOWN_ERROR_MESSAGES = [
  /^japaneseNumerals is empty$/,
  /^length of japaneseNumerals is too long$/,
  /^Input contains invalid character\. /,
  /^Wrong sequence of numerals$/,
  /^[十百千拾] appears more than once in subsequence$/,
  /^Positional notation following [十百千拾] must be less than 10{1,3}$/,
  /^"一百" and "一十" are invalid in common writing\. /,
  /^"一拾" is invalid\. /,
  /^Formal numerals \(壱,弐,参\) cannot be used in positional notation$/,
  /^万,億,兆,京,垓 cannot be adjacent to each other or be the first character of the sequence$/,
  /^万,億,兆,京,垓 must appear in descending order without repetition$/,
  /^Each group delimited by 万,億,兆,京,垓 must be less than 10000$/,
  /^Each place \(十,百,千,拾\) should not have more than one digit$/,
  /^Each place \(十,百,千,拾\) should not start with zero$/,
  /^Positional notation or place of "一" should not start with zero$/,
  /^if "千" directly precedes the name of powers of myriad, "一" is normally attached before "千"$/
];

describe('japanese-numerals-to-bigint (property-based)', function () {
  it('converts positional notation of any number up to 32 digits back to the number', async function () {
    await fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 10n ** BigInt(MAX_LENGTH) - 1n }), fc.boolean(), (value, formal) => {
        assert(japaneseNumeralsToBigInt(positional(value, formal)) === value);
      })
    );
  });

  it('rejects positional notation of two or more digits containing formal numerals', async function () {
    await fc.assert(
      fc.property(
        fc.bigInt({ min: 10n, max: 10n ** BigInt(MAX_LENGTH) - 1n }),
        fc.array(fc.boolean(), { minLength: MAX_LENGTH, maxLength: MAX_LENGTH }),
        (value, formalFlags) => {
          const text = value
            .toString()
            .split('')
            .map((d, i) => digitChar(Number(d), formalFlags[i] ?? false))
            .join('');
          fc.pre(/[壱弐参]/.test(text));
          assert.throws(
            () => japaneseNumeralsToBigInt(text),
            /^Error: Formal numerals \(壱,弐,参\) cannot be used in positional notation$/
          );
        }
      )
    );
  });

  it('converts place value notation (mixed with daiji and positional notation) back to the number', async function () {
    await fc.assert(
      fc.property(
        fc.array(fc.option(groupSpecArb, { nil: undefined }), { minLength: 1, maxLength: MYRIADS.length }),
        (groups) => {
          const { text, value } = renderPlaceValueNotation(groups);
          if (text.length <= MAX_LENGTH) {
            assert(japaneseNumeralsToBigInt(text) === value);
          } else {
            assert.throws(() => japaneseNumeralsToBigInt(text), /^Error: length of japaneseNumerals is too long$/);
          }
        }
      )
    );
  });

  it('returns a non-negative bigint or throws Error with a known message for any string', async function () {
    await fc.assert(
      fc.property(inputArb, (input) => {
        let result: bigint;
        try {
          result = japaneseNumeralsToBigInt(input);
        } catch (err) {
          assert(err instanceof Error);
          assert(err.constructor === Error);
          const message = err.message;
          assert(KNOWN_ERROR_MESSAGES.some((pattern) => pattern.test(message)));
          return;
        }
        assert(typeof result === 'bigint');
        assert(result >= 0n);
      })
    );
  });

  it('decomposes accepted "x M y" (M: the first name of powers of myriad) into x * M + y where 0 < x < 10000 and y < M', async function () {
    await fc.assert(
      fc.property(inputArb, (input) => {
        const value = tryConvert(input);
        const index = input.search(/[万億兆京垓]/);
        fc.pre(value !== undefined && index !== -1);
        const unit = 10000n ** BigInt(MYRIADS.indexOf(input.charAt(index) as (typeof MYRIADS)[number]));
        const x = japaneseNumeralsToBigInt(input.slice(0, index));
        const y = index + 1 < input.length ? japaneseNumeralsToBigInt(input.slice(index + 1)) : 0n;
        assert(x > 0n && x < 10000n);
        assert(y < unit);
        assert(value === x * unit + y);
      })
    );
  });

  it('accepts exactly the strings that the grammar accepts', async function () {
    await fc.assert(
      fc.property(inputArb, (input) => {
        assert((tryConvert(input) !== undefined) === isAccepted(input));
      }),
      // random strings rarely hit the border between acceptance and rejection
      { numRuns: 2000 }
    );
  });

  it('accepts every notation generated from the grammar unless it is too long', async function () {
    await fc.assert(
      fc.property(fc.stringMatching(NOTATION), (text) => {
        if (text.length <= MAX_LENGTH) {
          assert(typeof japaneseNumeralsToBigInt(text) === 'bigint');
        } else {
          assert.throws(() => japaneseNumeralsToBigInt(text), /^Error: length of japaneseNumerals is too long$/);
        }
      }),
      { numRuns: 1000 }
    );
  });

  it('throws TypeError for any non-string input', async function () {
    await fc.assert(
      fc.property(
        fc.anything().filter((v) => typeof v !== 'string'),
        (input) => {
          assert.throws(() => {
            // @ts-expect-error: intentionally passing a non-string value to test the runtime guard for JS callers
            japaneseNumeralsToBigInt(input);
          }, TypeError);
        }
      )
    );
  });
});
