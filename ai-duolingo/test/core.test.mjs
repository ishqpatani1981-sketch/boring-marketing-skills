import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/core.js';
import { LESSONS, QUESTIONS, CHALLENGES } from '../js/course.js';
import { parseCsv } from '../scripts/build-data.mjs';

const D = '2026-03-10';
test('streak counts back from today or yesterday, and breaks on a gap', () => {
  const s = C.blank();
  s.days = { '2026-03-09': 10, '2026-03-08': 10, '2026-03-06': 10 };
  assert.equal(C.streak(s, D), 2);
  C.addXp(s, 5, D); assert.equal(C.streak(s, D), 3);
  assert.equal(C.streak(s, '2026-03-13'), 0);
});
test('days survive month ends and clock changes', () => {
  assert.equal(C.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(C.addDays('2026-03-28', 2), '2026-03-30');
});
test('freezes cover a gap only when the plan has enough', () => {
  const make = tier => Object.assign(C.blank(), { tier, days: { '2026-03-07': 10 } });
  const free = make('free'), pro = make('pro');
  assert.equal(C.applyFreezes(free, D), 0);
  assert.equal(C.applyFreezes(pro, D), 2);
  assert.equal(C.streak(pro, D), 1);
  assert.equal(C.applyFreezes(pro, D), 0);
  const long = Object.assign(make('pro'), { days: { '2026-03-01': 10 } });
  assert.equal(C.applyFreezes(long, D), 0); assert.equal(long.froze.used, 0);
  assert.equal(C.applyFreezes(Object.assign(C.blank(), { tier: 'ultra' }), D), 0);
});
test('review spacing grows when right and resets when wrong', () => {
  const s = C.blank();
  C.mark(s, 'a', true, D); assert.equal(s.q.a[1], '2026-03-11');
  C.mark(s, 'a', true, '2026-03-11'); assert.equal(s.q.a[1], '2026-03-14');
  C.mark(s, 'a', false, '2026-03-14'); assert.deepEqual(s.q.a, [0, '2026-03-14', 2, 1]);
  assert.deepEqual(C.due(s, '2026-03-14'), ['a']); assert.deepEqual(C.due(s, D), []);
});
test('daily limits follow the plan and reset the next day', () => {
  const s = C.rollDay(C.blank(), D); s.today.coach = 5;
  assert.equal(C.left(s, 'coach', D), 0);
  s.tier = 'pro'; assert.equal(C.left(s, 'coach', D), 10);
  s.tier = 'ultra'; assert.equal(C.left(s, 'coach', D), Infinity);
  s.tier = 'free'; assert.equal(C.left(s, 'coach', '2026-03-11'), 5);
});
test('every plan gives at least what the one below it gives', () => {
  for (const k of ['coach', 'bluff', 'prompts', 'freezes', 'drill', 'studio'])
    assert.ok(C.PLANS.free[k] <= C.PLANS.pro[k] && C.PLANS.pro[k] <= C.PLANS.ultra[k], k);
});
const solve = q => ({ mc: 0, multi: Array.from({ length: q.n }, (_, i) => i).reverse(), order: q.o?.map((_, i) => i), match: q.p?.map((_, i) => i), fill: q.a, spot: q.a, num: q.a, write: q.ex })[q.t];
test('every question is solvable, explained and rejects a wrong answer', () => {
  assert.equal(LESSONS.length, 24); assert.equal(Object.keys(QUESTIONS).length, 144);
  for (const q of Object.values(QUESTIONS)) {
    assert.ok(q.q && q.w, q.id);
    assert.equal(C.grade(q, solve(q)), true, q.id);
    const wrong = { mc: 1, multi: [0], order: q.o?.map((_, i) => i).reverse(), match: q.p?.map((_, i) => (i + 1) % q.p.length), fill: [], spot: (q.a + 1) % (q.s?.length || 1), num: q.a - q.tol - 1, write: 'help' }[q.t];
    assert.equal(C.grade(q, wrong), false, q.id);
    if (q.o) assert.equal(new Set(q.o).size, q.o.length, q.id);
    if (q.t === 'fill') assert.equal(q.x.split('___').length - 1, q.a.length, q.id);
    if (q.t === 'num') assert.ok(q.a >= q.min && q.a <= q.max && (q.a - q.min) % q.step === 0, q.id);
  }
});
test('the longest option is not a giveaway', () => {
  const mc = Object.values(QUESTIONS).filter(q => q.t === 'mc');
  const longest = mc.filter(q => q.o[0].length >= Math.max(...q.o.map(o => o.length)));
  assert.ok(longest.length / mc.length < 0.35, `${longest.length} of ${mc.length}`);
});
test('prompt checker spots missing parts and ignores very short text', () => {
  assert.deepEqual(C.checkPrompt('write table', ['task', 'format']).map(c => c.ok), [false, false]);
  const r = C.checkPrompt('Write a reply to my landlord about the leak, please and thanks', ['task', 'context', 'tone', 'length']);
  assert.deepEqual(r.map(c => c.ok), [true, true, false, false]);
  for (const c of CHALLENGES) for (const n of c.need) assert.ok(C.RULES[n], n);
});
test('damaged saves still open', () => {
  assert.equal(C.revive(null).tier, 'free');
  const s = C.revive({ tier: 'gold', days: 'oops', xp: 12, courses: {} });
  assert.equal(s.tier, 'free'); assert.deepEqual(s.days, {}); assert.equal(s.xp, 12); assert.deepEqual(s.courses, []);
});
test('Claude-written courses are filtered', () => {
  const ok = { type: 'choice', q: 'Q', options: ['a', 'b', 'c'], why: 'w' };
  const c = C.cleanCourse({ name: 'X', lessons: [{ name: 'L', teach: ['t'], questions: [ok, ok, { type: 'choice', q: 'dup', options: ['a', 'a', 'b'] }, { type: 'odd' }, null] }, { name: 'empty', questions: [] }] });
  assert.equal(c.lessons.length, 1); assert.equal(c.lessons[0].qs.length, 2);
  assert.equal(C.cleanCourse('nope'), null); assert.equal(C.cleanCourse({ lessons: [{}] }), null);
});
test('calibration needs enough rounds', () => {
  assert.equal(C.calibration({ 95: [3, 3] }), null);
  assert.equal(C.calibration({ 95: [10, 6] }).gap, 35);
});
test('cost sums', () => assert.equal(C.costFor({ in: 2, out: 10 }, 1000, 500, 1000), 7));
test('csv with quotes, commas and line breaks', () => {
  assert.deepEqual(parseCsv('a,b\n"x, ""y""\nz",2\n'), [{ a: 'x, "y"\nz', b: '2' }]);
});
test('data files say where they came from', () => {
  for (const f of ['bluffs', 'prompts', 'models', 'playbooks']) {
    const d = JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
    assert.ok(d.source && d.licence && d.url.startsWith('https://') && d.fetched && d.items.length, f);
  }
  for (const b of JSON.parse(readFileSync(new URL('../data/bluffs.json', import.meta.url))).items) assert.notEqual(b.yes, b.no);
});
