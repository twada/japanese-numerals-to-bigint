// Model-based conformance test: checks that the implementation agrees with
// the Quint specification (spec/japaneseNumerals.qnt).
//
// The Quint simulator runs the state machine of the specification, which types
// and deletes characters at random, and records in traces every notation it
// reaches together with what the specification says about the notation.
// This test replays the notations against the implementation.
//
// Run by `npm run test:conformance`, since it needs the Quint simulator.
import { describe, it, before, after } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { japaneseNumeralsToBigInt } from '../index.mts';

const SPEC = join(import.meta.dirname, '..', '..', 'spec', 'japaneseNumerals.qnt');
const TRACES = 2000;
const STEPS_PER_TRACE = 60;
// set QUINT_SEED to reproduce a failure
const seed = process.env['QUINT_SEED'] ?? '0x' + randomBytes(8).toString('hex');

// Subset of the Informal Trace Format (ITF) written by `quint run --out-itf`
// https://apalache-mc.org/docs/adr/015adr-trace.html
type ItfMeaning = { tag: 'Denotes'; value: { '#bigint': string } } | { tag: 'Rejected' };
type ItfState = { typed: string[]; expected: ItfMeaning };
type ItfTrace = { states: ItfState[] };

// undefined means that the specification rejects the notation
type Expectations = Map<string, bigint | undefined>;

function generateExpectations(dir: string): Expectations {
  execFileSync(
    'quint',
    [
      'run',
      SPEC,
      '--no-invariant',
      '--seed=' + seed,
      '--max-samples=' + TRACES,
      '--n-traces=' + TRACES,
      '--max-steps=' + STEPS_PER_TRACE,
      '--out-itf=' + join(dir, 'trace_{seq}.itf.json')
    ],
    { stdio: 'pipe' }
  );
  const expectations: Expectations = new Map();
  for (const file of readdirSync(dir)) {
    const trace = JSON.parse(readFileSync(join(dir, file), 'utf8')) as ItfTrace;
    for (const { typed, expected } of trace.states) {
      expectations.set(typed.join(''), expected.tag === 'Denotes' ? BigInt(expected.value['#bigint']) : undefined);
    }
  }
  return expectations;
}

function describeResult(convert: () => bigint): string {
  try {
    return String(convert());
  } catch (err) {
    assert(err instanceof Error);
    return 'Error: ' + err.message;
  }
}

describe('conformance to the Quint specification (seed: ' + seed + ')', function () {
  let dir: string;
  let expectations: Expectations;

  before(function () {
    dir = mkdtempSync(join(tmpdir(), 'japanese-numerals-itf-'));
    expectations = generateExpectations(dir);
  });

  after(function () {
    rmSync(dir, { recursive: true, force: true });
  });

  it('explores enough accepted and rejected notations to be meaningful', function () {
    const accepted = [...expectations.values()].filter((value) => value !== undefined).length;
    assert(accepted >= 500);
    assert(expectations.size - accepted >= 5000);
  });

  it('returns the number the specification says for accepted notations, and throws Error for rejected ones', function () {
    const disagreements: string[] = [];
    for (const [notation, expected] of expectations) {
      const actual = describeResult(() => japaneseNumeralsToBigInt(notation));
      const specified = expected === undefined ? 'Error' : String(expected);
      if (expected === undefined ? !actual.startsWith('Error: ') : actual !== specified) {
        disagreements.push(`"${notation}": specification says ${specified}, implementation says ${actual}`);
      }
    }
    assert.deepEqual(disagreements.sort(), []);
  });
});
