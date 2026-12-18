import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSEMBLY_PARTS,
  computeAssemblyCompletionPct,
  gradeAssemblyPartAnswer,
} from './carAssembly';

test('car assembly includes all 8 core mechanical subsystems', () => {
  assert.equal(ASSEMBLY_PARTS.length, 8);
  const ids = new Set(ASSEMBLY_PARTS.map((p) => p.id));
  assert.equal(ids.size, 8);
});

test('gradeAssemblyPartAnswer validates exact and tolerance inputs cleanly', () => {
  const chassis = ASSEMBLY_PARTS.find((p) => p.id === 'chassis')!;
  assert.equal(gradeAssemblyPartAnswer(chassis, 9.9), true);
  assert.equal(gradeAssemblyPartAnswer(chassis, '9.90 m³'), true);
  assert.equal(gradeAssemblyPartAnswer(chassis, 14), false);
});

test('computeAssemblyCompletionPct computes deduplicated percentage', () => {
  assert.equal(computeAssemblyCompletionPct([]), 0);
  assert.equal(computeAssemblyCompletionPct(['chassis', 'engine', 'chassis']), 25);
  assert.equal(
    computeAssemblyCompletionPct(ASSEMBLY_PARTS.map((p) => p.id)),
    100
  );
});
