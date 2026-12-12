'use strict';
/**
 * Scoring rules
 *  - Auto-graded items: multiple choice (mcq), true/false (tf) and calculations with a
 *    single numeric answer (numeric, accepted within +/-2% of the answer key value).
 *  - Short-answer items are shown for self-review with the model answer from the book
 *    and are NOT counted in the score.
 *  - Module score = correct auto-graded items / auto-graded items x 100.
 *  - Pass = score >= pass mark (module override, else global setting; default 75%).
 *  - Module result shown to staff and admin = best submitted attempt.
 *  - Overall score = mean of the best score of every module the person has attempted.
 *  - Completion = modules passed / active modules that have a quiz.
 */
const GRADED = new Set(['mcq', 'tf', 'numeric']);
const NUMERIC_TOLERANCE = 0.02;

function parseNumber(input) {
  if (input === undefined || input === null) return NaN;
  const m = String(input).replace(/,/g, '').match(/-?\d*\.?\d+/);
  return m ? parseFloat(m[0]) : NaN;
}

function gradeQuestion(q, response) {
  if (!GRADED.has(q.type)) return { graded: false, correct: null };
  if (response === undefined || response === null || response === '') return { graded: true, correct: false };
  if (q.type === 'numeric') {
    const v = parseNumber(response);
    if (Number.isNaN(v) || q.value === null || q.value === undefined) return { graded: true, correct: false };
    const tol = Math.max(Math.abs(q.value) * NUMERIC_TOLERANCE, 1e-9);
    return { graded: true, correct: Math.abs(v - q.value) <= tol };
  }
  return { graded: true, correct: String(response).trim().toLowerCase() === String(q.answer).trim().toLowerCase() };
}

function scoreAttempt(questions, responses, passMark) {
  let correct = 0, total = 0;
  const detail = questions.map((q) => {
    const r = responses[q.id];
    const g = gradeQuestion(q, r);
    if (g.graded) { total++; if (g.correct) correct++; }
    return { id: q.id, response: r ?? null, ...g };
  });
  const score = total ? Math.round((correct / total) * 1000) / 10 : 0;
  return { correct, total, score, passed: total > 0 && score >= passMark, detail };
}

function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

module.exports = { gradeQuestion, scoreAttempt, shuffle, parseNumber, GRADED };
