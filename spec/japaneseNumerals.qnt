// -*- mode: Bluespec; -*-

/// A specification of the notations accepted by `japaneseNumeralsToBigInt`
/// and of the numbers they denote.
///
/// The specification is written independently of the implementation:
/// it reads a notation left to right, the way the rules are explained in README,
/// whereas the implementation scans characters right to left with accumulators.
/// Agreement between the two is checked by `src/__tests__/conformance.spec.mts`.
///
/// Every rule names where it comes from in a comment starting with "Source:".
///   Wikipedia      - https://en.wikipedia.org/wiki/Japanese_numerals (section in parentheses)
///   original tests - examples in src/__tests__/test.mts since the first commit (469c69f)
///   PR #n          - a decision made in that pull request of twada/japanese-numerals-to-bigint
///   commit         - a change made by the maintainer in that commit
///   none           - mirrors the implementation, and nobody has confirmed that it is intended
module japaneseNumerals {
  // ---------------------------------------------------------------------
  // Vocabulary
  // ---------------------------------------------------------------------

  /// Quint has no operators over the characters of a string,
  /// so a notation is a list of one-character strings.
  type Notation = List[str]

  /// Basic numerals and their values. 壱, 弐 and 参 are formal numerals (daiji).
  /// Source: Wikipedia (Numbering in Japanese, Formal numbers)
  pure val DIGITS: str -> int = Map(
    "〇" -> 0, "一" -> 1, "二" -> 2, "三" -> 3, "四" -> 4,
    "五" -> 5, "六" -> 6, "七" -> 7, "八" -> 8, "九" -> 9,
    "壱" -> 1, "弐" -> 2, "参" -> 3
  )

  /// Places within a group, as exponents of 10. 拾 is the formal numeral of 十.
  /// Source: Wikipedia (Numbering in Japanese, Formal numbers)
  pure val PLACES: str -> int = Map("十" -> 1, "拾" -> 1, "百" -> 2, "千" -> 3)

  /// Names of powers of myriad and the numbers they stand for.
  /// Source: Wikipedia (Large numbers). Names above 垓 are not supported: commit 6ab6fc4
  pure val MYRIADS: str -> int = Map(
    "万" -> 10 ^ 4, "億" -> 10 ^ 8, "兆" -> 10 ^ 12, "京" -> 10 ^ 16, "垓" -> 10 ^ 20
  )

  pure val MYRIAD = 10000
  /// Source: original tests. The reason for 32 is not recorded
  pure val MAX_LENGTH = 32

  pure def isDigit(c: str): bool = DIGITS.keys().contains(c)
  pure def isMyriad(c: str): bool = MYRIADS.keys().contains(c)
  pure def isPlaceOf(c: str, exponent: int): bool = PLACES.keys().contains(c) and PLACES.get(c) == exponent
  pure def isValidChar(c: str): bool = isDigit(c) or isMyriad(c) or PLACES.keys().contains(c)

  /// What a notation means: the number it denotes, or nothing.
  type Meaning = Denotes(int) | Rejected

  // ---------------------------------------------------------------------
  // Positional notation: 二〇一七 is 2017
  // ---------------------------------------------------------------------

  /// Formal numerals (daiji) among the basic numerals.
  pure val FORMAL_DIGITS = Set("壱", "弐", "参")

  pure def isPositional(s: Notation): bool =
    if (s.length() == 0) false
    else and {
      // digits only, 〇 for zero
      // Source: Wikipedia (Decimal fractions: "the place value system, which uses zero")
      s.select(c => not(isDigit(c))).length() == 0,
      // the first digit is not 〇
      // Source: original tests
      s[0] != "〇",
      // formal numerals are written with places (壱百弐拾参) and not in positional notation (壱弐参),
      // so they are valid only as a single digit, which is the place of one (弐拾参)
      // Source: PR #9. Wikipedia (Formal numbers) gives the purpose of formal numerals but not this rule
      s.length() == 1 or s.select(c => FORMAL_DIGITS.contains(c)).length() == 0,
    }

  pure def positionalValue(s: Notation): int = s.foldl(0, (value, c) => value * 10 + DIGITS.get(c))

  // ---------------------------------------------------------------------
  // A group: at most one each of 千, 百 and 十 in this order,
  // followed by an optional tail in positional notation
  // ---------------------------------------------------------------------

  /// The result of reading the place of 10^exponent at the head of a notation.
  /// When the place is absent, `digit` is 0 and `rest` is the notation itself.
  type PlaceReading = { present: bool, wellFormed: bool, digit: int, rest: Notation }

  pure def readPlace(s: Notation, exponent: int): PlaceReading =
    if (s.length() >= 1 and isPlaceOf(s[0], exponent))
      // 十, 百 and 千 at the head are read as 一十, 一百 and 一千
      // Source: Wikipedia (Numbering in Japanese: "100 is just 百, and 1000 is just 千")
      { present: true, wellFormed: true, digit: 1, rest: s.slice(1, s.length()) }
    else if (s.length() >= 2 and isDigit(s[0]) and isPlaceOf(s[1], exponent))
      {
        present: true,
        wellFormed: and {
          // Source: original tests
          s[0] != "〇",
          // the digit 1 before 十 and 百 is written only in formal writing, where it is 壱:
          // 壱拾 and 壱百 are valid, 一十, 一拾 and 一百 are not (一千 is valid in common writing)
          // Source: Wikipedia (Numbering in Japanese, Formal numbers) for 一十, 一百 and 一千; PR #9 for 一拾
          not(s[0] == "一" and exponent < 3),
          // any other digit is valid, in common or formal writing, before either of 十 and 拾 (壱十, 二拾)
          // Source: PR #9
        },
        digit: DIGITS.get(s[0]),
        rest: s.slice(2, s.length()),
      }
    else
      { present: false, wellFormed: true, digit: 0, rest: s }

  pure def group(s: Notation): Meaning =
    // places are read in descending order, each at most once, where 十 and 拾 are the same place
    // Source: Wikipedia (Numbering in Japanese: "elements are combined from largest to smallest");
    // PR #9 for 十 and 拾
    val thousands = s.readPlace(3)
    val hundreds = thousands.rest.readPlace(2)
    val tens = hundreds.rest.readPlace(1)
    // positional notation can follow places (五千八〇〇), also after a formal digit of a place (弐千八〇〇)
    // Source: original tests; PR #9 for 弐千八〇〇, accepted for the time being
    val positionalTail = tens.rest
    val tailValue = positionalValue(positionalTail)
    // the tail must not reach the lowest place written before it:
    // 五千八〇〇 is 5800, but 二千一二三四 is not a notation of 3234
    // Source: PR #9
    val tailFits =
      if (tens.present) tailValue < 10
      else if (hundreds.present) tailValue < 100
      else if (thousands.present) tailValue < 1000
      else true
    val wellFormed = and {
      s.length() > 0,
      thousands.wellFormed,
      hundreds.wellFormed,
      tens.wellFormed,
      positionalTail.length() == 0 or (isPositional(positionalTail) and tailFits),
    }
    if (wellFormed) Denotes(thousands.digit * 1000 + hundreds.digit * 100 + tens.digit * 10 + tailValue)
    else Rejected

  // ---------------------------------------------------------------------
  // Groups delimited by names of powers of myriad: 二億七万 is 200070000
  // ---------------------------------------------------------------------

  type MyriadReading = {
    wellFormed: bool,
    sum: int,
    // the number the last name read stands for, to require the descending order
    lastUnit: int,
    // characters read after the last name
    pending: Notation,
  }

  /// A group before a name of powers of myriad must be less than 10000,
  /// and 千 alone is written as 一千 there (一千万, not 千万).
  /// A group is required there (一万, not 万), and can be in positional notation (一〇万).
  /// Source: PR #7 for less than 10000; Wikipedia (Numbering in Japanese) for 一千万 and 一万;
  /// original tests for positional notation
  pure def groupBeforeMyriad(s: Notation): Meaning =
    if (s == ["千"]) Rejected
    else match group(s) {
      | Denotes(n) => if (n < MYRIAD) Denotes(n) else Rejected
      | Rejected => Rejected
    }

  pure def myriadNotation(s: Notation): Meaning =
    val reading = s.foldl(
      { wellFormed: true, sum: 0, lastUnit: 10 ^ 24, pending: [] },
      (acc, c) =>
        if (not(isMyriad(c))) { ...acc, pending: acc.pending.append(c) }
        else match groupBeforeMyriad(acc.pending) {
          | Denotes(n) => {
              // names appear in descending order without repetition
              // Source: PR #7
              wellFormed: acc.wellFormed and MYRIADS.get(c) < acc.lastUnit,
              sum: acc.sum + n * MYRIADS.get(c),
              lastUnit: MYRIADS.get(c),
              pending: [],
            }
          | Rejected => { ...acc, wellFormed: false, pending: [] }
        }
    )
    // the group after the last name may be omitted, or must be less than 10000 as well
    // Source: Wikipedia (Numbering in Japanese: "zeros are implied"); PR #7 for less than 10000
    val last = if (reading.pending.length() == 0) Denotes(0) else group(reading.pending)
    match last {
      | Denotes(n) => if (reading.wellFormed and n < MYRIAD) Denotes(reading.sum + n) else Rejected
      | Rejected => Rejected
    }

  // ---------------------------------------------------------------------
  // The specification of japaneseNumeralsToBigInt
  // ---------------------------------------------------------------------

  pure def meaning(s: Notation): Meaning =
    // Source: original tests
    if (s.length() == 0 or s.length() > MAX_LENGTH) Rejected
    // Source: original tests
    else if (s.select(c => not(isValidChar(c))).length() > 0) Rejected
    // 〇 alone is zero, and no other notation is
    // Source: original tests
    else if (s == ["〇"]) Denotes(0)
    else if (s.select(isMyriad).length() == 0) group(s)
    else myriadNotation(s)

  // ---------------------------------------------------------------------
  // Examples (run by `quint test`)
  // ---------------------------------------------------------------------

  run basicNumeralsTest = all {
    assert(meaning(["一", "二", "三"]) == Denotes(123)),
    assert(meaning(["〇"]) == Denotes(0)),
    assert(meaning(["壱"]) == Denotes(1)),
    assert(meaning(["壱", "弐", "参"]) == Rejected),
    assert(meaning(["一", "壱"]) == Rejected),
    assert(meaning(["壱", "〇"]) == Rejected),
    assert(meaning(["二", "〇", "一", "七"]) == Denotes(2017)),
    assert(meaning(["〇", "一"]) == Rejected),
    assert(meaning([]) == Rejected),
    assert(meaning(["第", "一"]) == Rejected),
  }

  run placeValueNotationTest = all {
    assert(meaning(["十"]) == Denotes(10)),
    assert(meaning(["百", "五"]) == Denotes(105)),
    assert(meaning(["三", "千", "二", "百", "一"]) == Denotes(3201)),
    assert(meaning(["千", "百", "十"]) == Denotes(1110)),
    assert(meaning(["一", "十"]) == Rejected),
    assert(meaning(["一", "百"]) == Rejected),
    assert(meaning(["壱", "拾"]) == Denotes(10)),
    assert(meaning(["壱", "十"]) == Denotes(10)),
    assert(meaning(["一", "拾"]) == Rejected),
    assert(meaning(["壱", "百", "壱", "拾"]) == Denotes(110)),
    assert(meaning(["壱", "百", "弐", "拾", "参"]) == Denotes(123)),
    assert(meaning(["二", "十", "参"]) == Denotes(23)),
    assert(meaning(["一", "千"]) == Denotes(1000)),
    assert(meaning(["十", "十"]) == Rejected),
    assert(meaning(["三", "十", "拾"]) == Rejected),
    assert(meaning(["十", "百", "千"]) == Rejected),
    assert(meaning(["〇", "十"]) == Rejected),
  }

  run positionalTailTest = all {
    assert(meaning(["五", "千", "八", "〇", "〇"]) == Denotes(5800)),
    assert(meaning(["百", "九", "九"]) == Denotes(199)),
    assert(meaning(["千", "〇", "〇", "五"]) == Rejected),
    assert(meaning(["弐", "千", "八", "〇", "〇"]) == Denotes(2800)),
    assert(meaning(["五", "千", "参", "〇", "〇"]) == Rejected),
    assert(meaning(["百", "弐", "参"]) == Rejected),
    assert(meaning(["二", "千", "一", "二", "三", "四"]) == Rejected),
    assert(meaning(["二", "十", "一", "五"]) == Rejected),
  }

  run myriadNotationTest = all {
    assert(meaning(["一", "万"]) == Denotes(10000)),
    assert(meaning(["十", "兆"]) == Denotes(10 ^ 13)),
    assert(meaning(["一", "垓"]) == Denotes(10 ^ 20)),
    assert(meaning(["二", "億", "七", "万"]) == Denotes(200070000)),
    assert(meaning(["一", "千", "万"]) == Denotes(10000000)),
    assert(meaning(["壱", "万"]) == Denotes(10000)),
    assert(meaning(["一", "〇", "万"]) == Denotes(100000)),
    assert(meaning(["壱", "〇", "万"]) == Rejected),
    assert(meaning(["千", "万"]) == Rejected),
    assert(meaning(["万"]) == Rejected),
    assert(meaning(["二", "万", "一", "万"]) == Rejected),
    assert(meaning(["一", "万", "一", "億"]) == Rejected),
    assert(meaning(["一", "億", "万"]) == Rejected),
    assert(meaning(["五", "万", "一", "〇", "〇", "〇", "〇"]) == Rejected),
    assert(meaning(["一", "〇", "〇", "〇", "〇", "万"]) == Rejected),
    assert(meaning(["九", "九", "九", "九", "万", "九", "九", "九", "九"]) == Denotes(99999999)),
    assert(meaning(["一", "〇", "〇", "〇", "〇", "〇", "〇", "〇", "〇"]) == Denotes(100000000)),
  }

  // ---------------------------------------------------------------------
  // State machine: a notation being typed character by character
  // ---------------------------------------------------------------------

  /// Every valid character, and "x" standing for all the invalid ones.
  pure val KEYS: Set[str] = DIGITS.keys().union(PLACES.keys()).union(MYRIADS.keys()).union(Set("x"))

  var typed: Notation
  /// What the specification says about `typed`.
  /// It is a variable so that it is recorded in traces for the conformance test.
  var expected: Meaning

  action init = all {
    typed' = [],
    expected' = meaning([]),
  }

  action typeKey = {
    nondet key = KEYS.oneOf()
    all {
      typed.length() <= MAX_LENGTH,
      typed' = typed.append(key),
      expected' = meaning(typed.append(key)),
    }
  }

  action backspace = all {
    typed.length() > 0,
    typed' = typed.slice(0, typed.length() - 1),
    expected' = meaning(typed.slice(0, typed.length() - 1)),
  }

  action step = any {
    typeKey,
    backspace,
  }

  // ---------------------------------------------------------------------
  // Properties of the specification itself
  // ---------------------------------------------------------------------

  /// `expected` is always what the specification says about `typed`.
  val expectedIsMeaning = expected == meaning(typed)

  /// 〇 is the only notation of zero.
  val zeroIsWrittenOnlyAsZero = expected == Denotes(0) iff typed == ["〇"]

  /// 拾 is the formal numeral of 十 and nothing else:
  /// writing 十 in place of every 拾 changes neither acceptance nor the number.
  val formalTenIsInterchangeable =
    expected == meaning(typed.foldl([], (s, c) => s.append(if (c == "拾") "十" else c)))

  /// A notation made only of digits denotes a number with as many digits as the notation.
  val positionalNotationKeepsLength =
    // 10 ^ typed.length()
    val bound = typed.foldl(1, (power, c) => power * 10)
    match expected {
      | Denotes(n) => typed.select(isDigit).length() < typed.length() or n == 0 or (bound <= n * 10 and n < bound)
      | Rejected => true
    }

  /// A notation split at its first name of powers of myriad.
  /// Without such names, `unit` is 0 and `before` is the notation itself.
  type Split = { before: Notation, unit: int, after: Notation }

  pure def splitAtFirstMyriad(s: Notation): Split =
    s.foldl({ before: [], unit: 0, after: [] }, (split, c) =>
      if (split.unit > 0) { ...split, after: split.after.append(c) }
      else if (isMyriad(c)) { ...split, unit: MYRIADS.get(c) }
      else { ...split, before: split.before.append(c) }
    )

  /// An accepted "x M y", where M is the first name of powers of myriad,
  /// denotes x * M + y where 0 < x < 10000 and y < M.
  val myriadDecomposition =
    val split = splitAtFirstMyriad(typed)
    val y = if (split.after.length() == 0) Denotes(0) else meaning(split.after)
    match expected {
      | Rejected => true
      | Denotes(n) =>
          if (split.unit == 0) true
          else match meaning(split.before) {
            | Rejected => false
            | Denotes(x) => match y {
                | Rejected => false
                | Denotes(rest) => 0 < x and x < MYRIAD and rest < split.unit and n == x * split.unit + rest
              }
          }
    }

  val specIsSound = all {
    expectedIsMeaning,
    zeroIsWrittenOnlyAsZero,
    formalTenIsInterchangeable,
    positionalNotationKeepsLength,
    myriadDecomposition,
  }
}
