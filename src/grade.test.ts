import assert from 'node:assert/strict';
import test from 'node:test';
import { aggregateFor, gradeFor, scoreSummary } from './grade';
import { SUBJECTS, type Subject } from './types';

test('maps marks to the WAEC 1–9 grade boundaries', () => {
  assert.deepEqual(
    [80, 79, 70, 69, 65, 64, 60, 59, 55, 54, 50, 49, 45, 44, 40, 39, 0].map(gradeFor),
    [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9],
  );
});

test('calculates summary from entered marks and preserves a real zero total', () => {
  assert.deepEqual(scoreSummary({ English: 0, Math: 100 }), {
    total: 100,
    average: 50,
    enteredCount: 2,
    overallGrade: 6,
  });
  assert.deepEqual(scoreSummary({ English: 0 }), {
    total: 0,
    average: 0,
    enteredCount: 1,
    overallGrade: 9,
  });
});

test('aggregate uses all four compulsory grades and the two best remaining grades', () => {
  const scores = Object.fromEntries(SUBJECTS.map((subject) => [subject, 50])) as Partial<Record<Subject, number>>;
  scores.English = 80;
  scores.Math = 70;
  scores.Science = 65;
  scores['Social Studies'] = 60;
  scores.Dangme = 40;
  scores.RME = 55;
  scores['Career Tech'] = 100;
  scores.French = 80;

  assert.equal(aggregateFor(scores), 1 + 2 + 3 + 4 + 1 + 1);
  delete scores.Computing;
  delete scores['Creative Arts and Design'];
  assert.equal(aggregateFor(scores), 12);
});

test('does not assign aggregate until all core marks and two elective marks exist', () => {
  assert.equal(aggregateFor({ English: 80, Math: 75, Science: 70, Dangme: 80, RME: 70 }), null);
  assert.equal(aggregateFor({
    English: 80, Math: 75, Science: 70, 'Social Studies': 65, Dangme: 80,
  }), null);
});
