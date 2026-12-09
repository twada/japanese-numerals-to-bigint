// -*- mode: Bluespec; -*-

/// Lists every notation of up to MAX_CATALOG_LENGTH characters that the specification accepts,
/// so that people can review what the specification says by looking at concrete notations.
/// Summarized by `npm run review:spec`.
module catalog {
  import japaneseNumerals as numerals from "./japaneseNumerals"

  pure val MAX_CATALOG_LENGTH = 4

  type Entry = { notation: numerals::Notation, value: int }

  pure def valueOf(meaning: numerals::Meaning): int = match meaning {
    | Denotes(n) => n
    | Rejected => -1
  }

  /// The catalog is a variable so that it is written to a trace.
  var accepted: Set[Entry]

  action init = all {
    numerals::typed' = [],
    numerals::expected' = numerals::meaning([]),
    accepted' = numerals::KEYS.exclude(Set("x")).allListsUpTo(MAX_CATALOG_LENGTH)
      .map(s => { notation: s, value: valueOf(numerals::meaning(s)) })
      .filter(entry => entry.value >= 0),
  }

  action step = all {
    numerals::typed' = numerals::typed,
    numerals::expected' = numerals::expected,
    accepted' = accepted,
  }
}
