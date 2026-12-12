'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { gradeQuestion, scoreAttempt } = require('../src/scoring');

test('multiple choice and true/false grading', () => {
  assert.deepStrictEqual(gradeQuestion({ type: 'mcq', answer: 'd' }, 'd'), { graded: true, correct: true });
  assert.deepStrictEqual(gradeQuestion({ type: 'mcq', answer: 'd' }, 'a'), { graded: true, correct: false });
  assert.deepStrictEqual(gradeQuestion({ type: 'tf', answer: 'false' }, 'false'), { graded: true, correct: true });
  assert.deepStrictEqual(gradeQuestion({ type: 'mcq', answer: 'd' }, undefined), { graded: true, correct: false });
});

test('numeric answers accepted within 2%', () => {
  const q = { type: 'numeric', value: 0.75, answer: '0.75 mL' };
  assert.ok(gradeQuestion(q, '0.75').correct);
  assert.ok(gradeQuestion(q, '0.76 mL').correct);
  assert.ok(!gradeQuestion(q, '0.8').correct);
  assert.ok(gradeQuestion({ type: 'numeric', value: 1200 }, '1,200').correct);
});

test('short answers are not scored', () => {
  assert.deepStrictEqual(gradeQuestion({ type: 'short', answer: 'x' }, 'x'), { graded: false, correct: null });
});

test('attempt score and pass mark', () => {
  const qs = [
    { id: 'a', type: 'mcq', answer: 'a' }, { id: 'b', type: 'mcq', answer: 'b' },
    { id: 'c', type: 'tf', answer: 'true' }, { id: 'd', type: 'numeric', value: 5 }, { id: 'e', type: 'short', answer: 'z' },
  ];
  const r = scoreAttempt(qs, { a: 'a', b: 'b', c: 'true', d: '4' }, 75);
  assert.strictEqual(r.total, 4);
  assert.strictEqual(r.correct, 3);
  assert.strictEqual(r.score, 75);
  assert.strictEqual(r.passed, true);
  assert.strictEqual(scoreAttempt(qs, { a: 'a' }, 75).passed, false);
});

test('every module in the content file has a scored quiz', () => {
  const data = require('../content/modules.json');
  for (const m of data.modules) {
    const scored = m.questions.filter((q) => q.type !== 'short');
    assert.ok(scored.length >= 8, `chapter ${m.chapter} has only ${scored.length} scored questions`);
    for (const q of scored.filter((x) => x.type === 'mcq')) {
      assert.ok(q.options.some((o) => o.key === q.answer), `${q.id} answer key not among options`);
    }
  }
});
