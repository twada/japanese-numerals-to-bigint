// Prints a summary of the Quint specification (spec/japaneseNumerals.qnt) for people to review:
// which short notations it accepts and where it draws the line between acceptance and rejection.
//
// The specification is a formula, and a formula can be wrong in ways that no tool detects.
// Looking at the concrete notations it accepts and rejects is how people notice such mistakes.
//
// Run by `npm run review:spec`, since it needs the Quint simulator.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { japaneseNumeralsToBigInt } from '../index.mts';
import { isAccepted as grammarAccepts } from './grammar.mts';

const CATALOG = join(import.meta.dirname, '..', '..', 'spec', 'catalog.qnt');
// must be the same as MAX_CATALOG_LENGTH of the catalog
const MAX_LENGTH = 4;
// shapes of longer notations are too many to look through
const MAX_LENGTH_OF_ACCEPTED_SHAPES = 3;
const CHARS = '〇一二三四五六七八九壱弐参十拾百千万億兆京垓'.split('');
// characters that stand for the same number in common and formal writing
const VARIANTS = [
  ['一', '壱'],
  ['二', '弐'],
  ['三', '参'],
  ['十', '拾']
] as const;

type ItfCatalog = { states: { accepted: { '#set': { notation: string[]; value: { '#bigint': string } }[] } }[] };

// notations that the specification accepts and the numbers they denote
function readCatalog(): Map<string, bigint> {
  const dir = mkdtempSync(join(tmpdir(), 'japanese-numerals-catalog-'));
  try {
    const itf = join(dir, 'catalog.itf.json');
    execFileSync(
      'quint',
      ['run', CATALOG, '--no-invariant', '--max-samples=1', '--max-steps=0', '--verbosity=0', '--out-itf=' + itf],
      { stdio: 'pipe' }
    );
    const [state] = (JSON.parse(readFileSync(itf, 'utf8')) as ItfCatalog).states;
    assert(state !== undefined);
    return new Map(state.accepted['#set'].map((entry) => [entry.notation.join(''), BigInt(entry.value['#bigint'])]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function allNotations(maxLength: number): string[] {
  let notations: string[] = [];
  let ofLength = [''];
  for (let length = 1; length <= maxLength; length++) {
    ofLength = ofLength.flatMap((prefix) => CHARS.map((char) => prefix + char));
    notations = notations.concat(ofLength);
  }
  return notations;
}

function implementationSays(notation: string): string {
  try {
    return String(japaneseNumeralsToBigInt(notation));
  } catch (err) {
    assert(err instanceof Error);
    return err.message;
  }
}

// Characters are interchangeable when replacing one with the other at any position of any notation
// never changes whether the notation is accepted.
function interchangeableChars(notations: string[], accepted: Map<string, bigint>): string[][] {
  // for each notation with a hole, which characters make it accepted when put into the hole
  const charsAcceptedInContext = new Map<string, Set<string>>();
  for (const notation of notations) {
    if (!accepted.has(notation)) {
      continue;
    }
    for (let i = 0; i < notation.length; i++) {
      const context = notation.slice(0, i) + '_' + notation.slice(i + 1);
      const chars = charsAcceptedInContext.get(context) ?? new Set();
      charsAcceptedInContext.set(context, chars.add(notation.charAt(i)));
    }
  }
  const classes: string[][] = [];
  for (const char of CHARS) {
    const found = classes.find((members) =>
      [...charsAcceptedInContext.values()].every((chars) => chars.has(char) === chars.has(members[0] as string))
    );
    if (found === undefined) {
      classes.push([char]);
    } else {
      found.push(char);
    }
  }
  return classes;
}

const accepted = readCatalog();
const notations = allNotations(MAX_LENGTH);
const classes = interchangeableChars(notations, accepted);
const representativeOf = new Map(classes.flatMap((members) => members.map((char) => [char, members[0] as string])));

const MYRIADS = ['万', '億', '兆', '京', '垓'];

// The notation with every character replaced by the representative of its class.
// Names of powers of myriad differ only in their order, so those in descending order
// are replaced by the smallest names in descending order (一兆二億 is shown as 一億二万).
function shapeOf(notation: string): string {
  const chars = notation.split('').map((char) => representativeOf.get(char) as string);
  const names = chars.filter((char) => MYRIADS.includes(char));
  if (names.every((name, i) => i === 0 || MYRIADS.indexOf(names[i - 1] as string) > MYRIADS.indexOf(name))) {
    let rest = names.length;
    return chars.map((char) => (MYRIADS.includes(char) ? MYRIADS[--rest] : char)).join('');
  }
  return chars.join('');
}

function countByShape(members: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const notation of members) {
    counts.set(shapeOf(notation), (counts.get(shapeOf(notation)) ?? 0) + 1);
  }
  return counts;
}

const isAccepted = (notation: string): boolean => accepted.has(notation);
// a shape must not hide a difference between acceptance and rejection
for (const notation of notations) {
  assert(isAccepted(notation) === isAccepted(shapeOf(notation)), `${notation} differs from its shape`);
}
const lines: string[] = [];
const print = (line = ''): void => {
  lines.push(line);
};

print('# Review of the specification of Japanese numerals');
print();
print(`Every notation of up to ${MAX_LENGTH} characters: ${notations.length} notations, ${accepted.size} accepted.`);
print();

const disagreements = notations.filter((notation) => {
  const expected = accepted.get(notation);
  const actual = implementationSays(notation);
  return expected === undefined ? /^\d+$/.test(actual) : actual !== String(expected);
});
print('## Agreement with the implementation');
print();
print(
  disagreements.length === 0
    ? 'The implementation agrees with the specification on all of them.'
    : `The implementation DISAGREES on ${disagreements.length} notations: ${disagreements.slice(0, 20).join(', ')}`
);
print();

const grammarDisagreements = notations.filter((notation) => grammarAccepts(notation) !== isAccepted(notation));
print('## Agreement with the grammar');
print();
print(
  grammarDisagreements.length === 0
    ? 'The grammar (src/__tests__/grammar.mts) accepts exactly the notations that the specification accepts.'
    : `The grammar DISAGREES on ${grammarDisagreements.length} notations: ${grammarDisagreements.slice(0, 20).join(', ')}`
);
print();

print('## Interchangeable characters');
print();
print('Replacing a character with another one of the same class never changes whether a notation is accepted.');
print('Notations below are shown as shapes: each character stands for every character of its class.');
print();
for (const members of classes) {
  print(`- ${members.join(' ')}`);
}
print();

print(`## Accepted shapes of up to ${MAX_LENGTH_OF_ACCEPTED_SHAPES} characters`);
print();
const acceptedShapes = countByShape(
  notations.filter((n) => n.length <= MAX_LENGTH_OF_ACCEPTED_SHAPES && isAccepted(n))
);
for (let length = 1; length <= MAX_LENGTH_OF_ACCEPTED_SHAPES; length++) {
  const shapes = [...acceptedShapes.keys()].filter((shape) => shape.length === length);
  print(`- ${length}: ` + shapes.map((shape) => `${shape} (${accepted.get(shape)})`).join(', '));
}
print();

print('## Shortest rejected shapes');
print();
print('Rejected notations that become accepted both by removing the first character and by removing the last one');
print('(or that are a single character). Each of them shows a rule of rejection at its smallest,');
print('grouped by what the implementation says about them.');
print();
const shortestRejected = notations.filter(
  (n) => !isAccepted(n) && (n.length === 1 || (isAccepted(n.slice(1)) && isAccepted(n.slice(0, -1))))
);
const shapesByMessage = new Map<string, string[]>();
for (const shape of countByShape(shortestRejected).keys()) {
  const message = implementationSays(shape);
  shapesByMessage.set(message, (shapesByMessage.get(message) ?? []).concat(shape));
}
for (const [message, shapes] of shapesByMessage) {
  print(`- ${message}`);
  print(`  - ${shapes.join(', ')}`);
}
print();

print('## Common and formal characters of the same number');
print();
print('Pairs of notations that differ only in writing one character in common or formal writing,');
print('where one is accepted and the other is rejected. Pairs that contain a shorter such pair are omitted.');
print();
for (const [common, formal] of VARIANTS) {
  // accepted notation -> rejected notation and the position where they differ
  const pairs = new Map<string, { rejected: string; position: number }>();
  for (const notation of notations.filter(isAccepted)) {
    for (let i = 0; i < notation.length; i++) {
      const char = notation.charAt(i);
      if (char === common || char === formal) {
        const other = notation.slice(0, i) + (char === common ? formal : common) + notation.slice(i + 1);
        if (!isAccepted(other)) {
          pairs.set(notation, { rejected: other, position: i });
        }
      }
    }
  }
  const containsShorterPair = (a: string, b: string, position: number): boolean => {
    for (let start = 0; start <= position; start++) {
      for (let end = position + 1; end <= a.length; end++) {
        if (end - start < a.length && pairs.get(a.slice(start, end))?.rejected === b.slice(start, end)) {
          return true;
        }
      }
    }
    return false;
  };
  // shown in actual characters, one pair for each shape
  const smallest = new Map<string, [accepted: string, rejected: string]>();
  for (const [a, { rejected, position }] of pairs) {
    if (!containsShorterPair(a, rejected, position) && !smallest.has(shapeOf(a))) {
      smallest.set(shapeOf(a), [a, rejected]);
    }
  }
  print(`### ${common} and ${formal}`);
  print();
  if (smallest.size === 0) {
    print('No such pair: they are interchangeable.');
  } else {
    print('| accepted | rejected | the implementation says |');
    print('|---|---|---|');
    for (const [a, b] of smallest.values()) {
      print(`| ${a} | ${b} | ${implementationSays(b)} |`);
    }
  }
  print();
}

console.log(lines.join('\n'));
