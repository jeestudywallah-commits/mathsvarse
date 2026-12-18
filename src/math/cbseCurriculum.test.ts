import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CBSE_CHAPTERS,
  CBSE_CLASSES,
  GAME_WORLDS,
  getChaptersByClass,
  gradeChapterMission,
} from './cbseCurriculum';

test('syllabus covers every chapter of CBSE Classes 9, 10, 11, and 12 cleanly', () => {
  for (const cls of CBSE_CLASSES) {
    const chs = getChaptersByClass(cls.id);
    assert.equal(
      chs.length,
      cls.expectedChapters,
      `${cls.label} expected ${cls.expectedChapters} chapters, got ${chs.length}`
    );
  }
  assert.equal(CBSE_CHAPTERS.length, 53);
});

test('all 5 worlds are represented across the curriculum and every mission grades accurately', () => {
  const representedWorlds = new Set(CBSE_CHAPTERS.map((c) => c.world));
  for (const w of GAME_WORLDS) {
    assert.equal(representedWorlds.has(w.id), true, `Missing chapters for world ${w.name}`);
  }

  for (const ch of CBSE_CHAPTERS) {
    for (const diff of ['beginner', 'intermediate', 'advanced'] as const) {
      const m = ch.missions[diff];
      assert.ok(m.prompt.length > 10);
      assert.ok(m.stepByStep.length >= 2);
      assert.equal(gradeChapterMission(m, m.answer), true, `Expected exact match on ${ch.id} ${diff}`);
      assert.equal(
        gradeChapterMission(m, m.answer + m.tolerance + 25),
        false,
        `Expected wrong answer rejection on ${ch.id} ${diff}`
      );
    }
  }
});
