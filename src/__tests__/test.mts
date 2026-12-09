import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { japaneseNumeralsToBigInt } from '../index.mts';

function testConv(spec: { input: string; expected: bigint }) {
  const input = spec.input;
  const expected = spec.expected;
  it('input: ' + input + ', expected: ' + expected, function () {
    assert(japaneseNumeralsToBigInt(input) === expected);
  });
}

describe('japanese-numerals-to-bigint', function () {
  describe('zero', function () {
    testConv({ input: '〇', expected: 0n });
  });
  describe('single digit', function () {
    testConv({ input: '一', expected: 1n });
    testConv({ input: '二', expected: 2n });
    testConv({ input: '三', expected: 3n });
    testConv({ input: '四', expected: 4n });
    testConv({ input: '五', expected: 5n });
    testConv({ input: '六', expected: 6n });
    testConv({ input: '七', expected: 7n });
    testConv({ input: '八', expected: 8n });
    testConv({ input: '九', expected: 9n });
    testConv({ input: '壱', expected: 1n });
    testConv({ input: '弐', expected: 2n });
    testConv({ input: '参', expected: 3n });
  });
  describe('positional notation', function () {
    testConv({ input: '三〇', expected: 30n });
    testConv({ input: '六八', expected: 68n });
    testConv({ input: '一六〇〇', expected: 1600n });
    testConv({ input: '二〇一七', expected: 2017n });
    testConv({ input: '一一一一一', expected: 11111n });
  });
  describe('numerals for places: 十,百,千', function () {
    testConv({ input: '二十', expected: 20n });
    testConv({ input: '五十九', expected: 59n });
    testConv({ input: '三百二', expected: 302n });
    testConv({ input: '四千五百', expected: 4500n });
  });
  describe('if starts with 十,百,千, treat them as 一十,一百,一千', function () {
    testConv({ input: '十', expected: 10n });
    testConv({ input: '十五', expected: 15n });
    testConv({ input: '百', expected: 100n });
    testConv({ input: '百十', expected: 110n });
    testConv({ input: '百八', expected: 108n });
    testConv({ input: '千六', expected: 1006n });
    testConv({ input: '千十', expected: 1010n });
    testConv({ input: '千百十', expected: 1110n });
  });
  describe('numerals for the name of powers of myriad: 万,億,兆', function () {
    testConv({ input: '百万', expected: 1000000n });
    testConv({ input: '一万五千八百', expected: 15800n });
    testConv({ input: '二億五千万', expected: 250000000n });
    testConv({ input: '十兆百億七百万', expected: 10010007000000n });
    testConv({ input: '百兆三', expected: 100000000000003n });
    testConv({ input: '二千万', expected: 20000000n });
    testConv({ input: '一千万', expected: 10000000n });
  });
  describe('mixture with positional notation', function () {
    testConv({ input: '一万五〇〇〇', expected: 15000n });
    testConv({ input: '一万五千八〇〇', expected: 15800n });
    testConv({ input: '九九九九万九九九九', expected: 99999999n });
    testConv({ input: '一億九九九九', expected: 100009999n });
  });
  describe('if 千 sen does not directly precede the name of powers of myriad or if numbers are lower than 2,000, attaching 一 ichi is optional.', function () {
    testConv({ input: '千五百', expected: 1500n });
    testConv({ input: '一千五百', expected: 1500n });
    testConv({ input: '千五百万', expected: 15000000n });
    testConv({ input: '一千五百万', expected: 15000000n });
  });
  describe('formal numerals called daiji: 壱,弐,参,拾', function () {
    testConv({ input: '参百弐拾壱', expected: 321n });
    testConv({ input: '壱万', expected: 10000n });
    testConv({ input: '弐千八〇〇', expected: 2800n });
    testConv({ input: '弐拾参', expected: 23n });
    testConv({ input: '拾弐万参千弐百拾壱', expected: 123211n });
  });
  describe('Number.MAX_SAFE_INTEGER => 9007199254740991', function () {
    testConv({ input: '九千七兆千九百九十二億五千四百七十四万九百九十一', expected: BigInt(Number.MAX_SAFE_INTEGER) });
    testConv({ input: '九〇〇七兆一九九二億五四七四万九九一', expected: BigInt(Number.MAX_SAFE_INTEGER) });
  });
  describe('Greater than Number.MAX_SAFE_INTEGER(9007199254740991)', function () {
    testConv({ input: '九千七兆千九百九十二億五千四百七十四万九百九十二', expected: 9007199254740992n });
    testConv({ input: '一京', expected: 10000000000000000n });
    testConv({ input: '一垓', expected: 100000000000000000000n });
  });
  describe('input length up to 32 characters', function () {
    testConv({
      input: '一二三四五六七八九〇一二三四五六七八九〇一二三四五六七八九〇一二',
      expected: 12345678901234567890123456789012n
    });
  });
  describe('exceptional cases', function () {
    describe('throws TypeError when input is not a string', function () {
      function notAString(input: unknown) {
        it(String(input), function () {
          assert.throws(function () {
            // @ts-expect-error: intentionally passing a non-string value to test the runtime guard for JS callers
            japaneseNumeralsToBigInt(input);
          }, new TypeError('japaneseNumerals argument must be a string'));
        });
      }
      notAString(1);
      notAString(1n);
      notAString(null);
      notAString(undefined);
      notAString(['一']);
    });
    describe('throws Error when input contains unsupported characters', function () {
      function unsupportedCharacters(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: Input contains invalid character\. Allows only 〇一二三四五六七八九壱弐参十百千拾万億兆京垓$/);
        });
      }
      unsupportedCharacters('第百十六回');
      unsupportedCharacters('百2');
      unsupportedCharacters('123');
    });
    it('throws Error when input string is empty', function () {
      assert.throws(function () {
        japaneseNumeralsToBigInt('');
      }, /^Error: japaneseNumerals is empty$/);
    });
    it('throws Error when input string is too long', function () {
      assert.throws(function () {
        japaneseNumeralsToBigInt('一二三四五六七八九〇一二三四五六七八九〇一二三四五六七八九〇一二三');
      }, /^Error: length of japaneseNumerals is too long$/);
    });
    describe('throws Error when input string is wrong sequence of numerals', function () {
      function wrongSequence(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /Wrong sequence of numerals/);
        });
      }
      wrongSequence('十百千');
      wrongSequence('三十七百九千');
      wrongSequence('百千');
      wrongSequence('十千');
      // 十 and 拾 are the same place
      wrongSequence('十拾');
      wrongSequence('三十拾');
      wrongSequence('九拾五十');
      it('十 and 拾 can be used in different groups delimited by 万,億,兆,京,垓', function () {
        assert(japaneseNumeralsToBigInt('三十万二拾') === 300020n);
      });
    });
    describe('throws Error when name of powers of 10 appears more than once in subsequence', function () {
      function wrongSequence(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /appears more than once in subsequence/);
        });
      }
      wrongSequence('十十');
      wrongSequence('二十五十');
      wrongSequence('三十二十');
      wrongSequence('八百五百');
    });
    describe('Positional notation following 十,百,千,拾 must be less than the place', function () {
      function positionalTailOverflow(input: string, message: RegExp) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, message);
        });
      }
      positionalTailOverflow('二十一五', /^Error: Positional notation following 十 must be less than 10$/);
      positionalTailOverflow('三拾壱〇', /^Error: Positional notation following 拾 must be less than 10$/);
      positionalTailOverflow('百一〇〇', /^Error: Positional notation following 百 must be less than 100$/);
      positionalTailOverflow('二百一九九', /^Error: Positional notation following 百 must be less than 100$/);
      positionalTailOverflow('二千一二三四', /^Error: Positional notation following 千 must be less than 1000$/);
      positionalTailOverflow('二千一二三四万', /^Error: Positional notation following 千 must be less than 1000$/);
      it('positional notation less than the place can follow', function () {
        assert(japaneseNumeralsToBigInt('二十五') === 25n);
        assert(japaneseNumeralsToBigInt('二百九九') === 299n);
        assert(japaneseNumeralsToBigInt('二千九九九') === 2999n);
        assert(japaneseNumeralsToBigInt('五千八〇〇') === 5800n);
      });
      it('the limit comes from the lowest place', function () {
        assert(japaneseNumeralsToBigInt('二千三百九九') === 2399n);
        assert.throws(function () {
          japaneseNumeralsToBigInt('二千三百一〇〇');
        }, /^Error: Positional notation following 百 must be less than 100$/);
      });
    });
    describe('"一百" and "一十" are invalid in common writing. 100 is just "百", and 10 is just "十"', function () {
      function explicitIchi(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /"一百" and "一十" are invalid in common writing\. 100 is just "百", and 10 is just "十"/);
        });
      }
      explicitIchi('一十');
      explicitIchi('一百');
      explicitIchi('一百一十');
      explicitIchi('四百一十五');
      it('in some cases, the digit 1 is explicitly written like 壱百壱拾 for 110, as opposed to 百十 in common writing.', function () {
        assert(japaneseNumeralsToBigInt('壱百壱拾') === 110n);
      });
    });
    describe('"一拾" is invalid. In formal writing the digit 1 is written as "壱", so 10 is "壱拾" or just "拾"', function () {
      function commonIchiBeforeFormalTen(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: "一拾" is invalid\. In formal writing the digit 1 is written as "壱", so 10 is "壱拾" or just "拾"$/);
        });
      }
      commonIchiBeforeFormalTen('一拾');
      commonIchiBeforeFormalTen('一拾七');
      commonIchiBeforeFormalTen('壱百一拾');
      commonIchiBeforeFormalTen('一拾万');
      it('the digit 1 written as 壱 is valid before both 拾 and 十', function () {
        assert(japaneseNumeralsToBigInt('壱拾') === 10n);
        assert(japaneseNumeralsToBigInt('壱十') === 10n);
        assert(japaneseNumeralsToBigInt('拾') === 10n);
      });
      it('一 in the place of one is valid after 拾', function () {
        assert(japaneseNumeralsToBigInt('拾一') === 11n);
      });
    });
    describe('万,億,兆,京,垓 must appear in descending order without repetition', function () {
      function wrongOrderOfMyriads(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: 万,億,兆,京,垓 must appear in descending order without repetition$/);
        });
      }
      wrongOrderOfMyriads('四万三億二兆');
      wrongOrderOfMyriads('一万一億');
      wrongOrderOfMyriads('一万一万');
      wrongOrderOfMyriads('一万二万');
      wrongOrderOfMyriads('二万一万');
      wrongOrderOfMyriads('三万二万一万');
      wrongOrderOfMyriads('二億一億');
      wrongOrderOfMyriads('五兆一万一万');
      wrongOrderOfMyriads('二千万一千万');
    });
    describe('Each group delimited by 万,億,兆,京,垓 must be less than 10000', function () {
      function groupOverflow(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: Each group delimited by 万,億,兆,京,垓 must be less than 10000$/);
        });
      }
      groupOverflow('一〇〇〇〇万');
      groupOverflow('五万一〇〇〇〇');
      groupOverflow('一万五〇〇〇〇');
      groupOverflow('拾四万三七九〇六');
      groupOverflow('二億七〇〇〇〇');
      groupOverflow('五億一〇〇〇〇万');
    });
    describe('万,億,兆,京,垓 cannot be adjacent to each other or be the first character of the sequence', function () {
      function wrongMyriads(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /万,億,兆,京,垓 cannot be adjacent to each other or be the first character of the sequence/);
        });
      }
      wrongMyriads('万');
      wrongMyriads('億');
      wrongMyriads('兆');
      wrongMyriads('兆億万');
    });
    describe('Each place (十,百,千,拾) should not have more than one digit', function () {
      function wrongNumberOfDigitsForPlaces(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: Each place \(十,百,千,拾\) should not have more than one digit$/);
        });
      }
      wrongNumberOfDigitsForPlaces('六七百');
      // not '"一百" and "一十" are invalid', since 一 is not the digit of the place
      wrongNumberOfDigitsForPlaces('一二十');
      wrongNumberOfDigitsForPlaces('一二百');
      wrongNumberOfDigitsForPlaces('一二拾');
      wrongNumberOfDigitsForPlaces('二〇〇十七');
      wrongNumberOfDigitsForPlaces('三四千五六七百');
    });
    describe('Each place (十,百,千,拾) should not start with zero', function () {
      function placesStartsWithZero(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /Each place \(十,百,千,拾\) should not start with zero/);
        });
      }
      placesStartsWithZero('〇十');
      placesStartsWithZero('〇千〇百〇十');
    });
    describe('Positional notation or place of "一" should not start with zero', function () {
      function placesStartsWithZero(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /Positional notation or place of "一" should not start with zero/);
        });
      }
      placesStartsWithZero('〇〇');
      placesStartsWithZero('〇十〇');
      placesStartsWithZero('〇一二三');
      placesStartsWithZero('十〇');
      placesStartsWithZero('千〇');
      placesStartsWithZero('千〇〇');
      placesStartsWithZero('〇万');
    });
    describe('Formal numerals (壱,弐,参) cannot be used in positional notation', function () {
      function formalInPositional(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /^Error: Formal numerals \(壱,弐,参\) cannot be used in positional notation$/);
        });
      }
      formalInPositional('壱弐参');
      formalInPositional('弐〇壱七');
      formalInPositional('一壱');
      formalInPositional('壱一');
      formalInPositional('壱〇');
      formalInPositional('一二参');
      formalInPositional('百弐参');
      formalInPositional('五千参〇〇');
      formalInPositional('壱〇万');
      formalInPositional('一万壱〇');
      it('a single formal numeral is the place of one, not positional notation', function () {
        assert(japaneseNumeralsToBigInt('参') === 3n);
        assert(japaneseNumeralsToBigInt('弐拾参') === 23n);
        assert(japaneseNumeralsToBigInt('二十参') === 23n);
        assert(japaneseNumeralsToBigInt('参万参') === 30003n);
      });
      it('formal numerals as the digit of a place can be followed by positional notation', function () {
        assert(japaneseNumeralsToBigInt('弐千八〇〇') === 2800n);
        assert(japaneseNumeralsToBigInt('弐千参百八〇') === 2380n);
      });
    });
    describe('if "千" directly precedes the name of powers of myriad, "一" is normally attached before "千"', function () {
      function senDirectlyPrecedesTheNameOfPowersOfMyriad(input: string) {
        it(input, function () {
          assert.throws(function () {
            japaneseNumeralsToBigInt(input);
          }, /if "千" directly precedes the name of powers of myriad, "一" is normally attached before "千"/);
        });
      }
      senDirectlyPrecedesTheNameOfPowersOfMyriad('千万');
      senDirectlyPrecedesTheNameOfPowersOfMyriad('一億千万');
      senDirectlyPrecedesTheNameOfPowersOfMyriad('億千万');
    });
  });
});
