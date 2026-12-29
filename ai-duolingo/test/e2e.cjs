// Drives the real page with a stand-in for Claude. Run: npm start, then node test/e2e.cjs
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const URL = process.env.URL || 'http://localhost:4173/', SHOTS = process.env.SHOTS;
const MINE = ['data', 'users', 'me1', 'progress'].join('/');
const mock = () => {
  const store = window.__store = JSON.parse(sessionStorage.db || '{}'), calls = window.__calls = [];
  const keep = () => { sessionStorage.db = JSON.stringify(store); };
  const doc = p => ({ get: async () => ({ exists: p in store, data: () => store[p], metadata: { fromCache: false } }), set: async v => { store[p] = structuredClone(v); keep(); }, delete: async () => { delete store[p]; keep(); } });
  const answer = p => p.includes('You mark prompts') ? { score: 7, good: 'Clear task.', fix: ['Add <b>length</b>'], rewrite: 'Better prompt' }
    : p.includes('You write short, accurate lessons') ? { name: 'Bike shop AI', lessons: [1, 2, 3].map(i => ({ name: 'Part ' + i, teach: ['Learn this.'], questions: [1, 2, 3].map(n => ({ type: 'choice', q: `Q${n}?`, options: ['yes', 'no', 'maybe', 'later'], why: 'Because.' })) })) }
    : p.includes('Two answers were written') ? { first: 8, second: 5, why: 'The first answer was clearer than the second.', lesson: 'Add a length.' }
    : p.includes('awkward inputs that might break it') ? [1, 2, 3, 4, 5].map(i => ({ kind: 'k' + i, input: 'in' + i })) : p.includes('Split this question') ? ['Part one?', 'Part two?', 'Part three?'] : null;
  const text = i => typeof i === 'string' ? i : i.map(m => m.content).join('\n');
  const sample = async (i, o = {}) => { calls.push({ p: text(i), web: o.webSearch }); if (window.__fail) throw { code: window.__fail }; const t = '## Hello\n<img src=x onerror="window.__pwned=1">\n- **one**\n\n| A | B |\n|---|---|\n| 1 | 2 |'; o.onText?.({ text: t, delta: t }); return { text: t, truncated: false, sources: o.webSearch ? [{ url: 'https://example.com', title: 'Source <i>' }, { url: 'javascript:alert(1)', title: 'bad' }] : undefined }; };
  sample.json = async i => { calls.push({ p: text(i) }); if (window.__fail) throw { code: window.__fail }; return answer(text(i)); };
  sample.limits = async () => ({ webSearch: { maxSearches: 5 } });
  const caps = { sample, user: { id: async () => 'me1' }, downloads: { save: async f => { window.__saved = f; } },
    db: { doc, collection: c => ({ limit: () => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/')).map(k => ({ data: () => store[k] })) }) }) }) } };
  window.claude = { use: async n => caps[n] ?? null };
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (w, h, ai = true) => { const c = await b.newContext({ viewport: { width: w, height: h } }); if (ai) await c.addInitScript(mock); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); return p; };
  const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(120); };
  const fits = async (p, n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide: ' + n);
  // Answers whatever question is showing, through the page's own controls.
  const solve = (p, wrong) => p.evaluate(async wrong => {
    const { QUESTIONS } = await import('./js/course.js'), $ = (s, t) => [...document.querySelectorAll(s)].find(e => t === undefined || e.querySelector('span')?.textContent === t || e.textContent === t);
    const pl = JSON.parse(localStorage['ai-duolingo.play']), q = QUESTIONS[pl.queue[pl.i]] || { t: 'mc', o: ['yes', 'no'] }, tap = (s, t) => { const e = $(s, t); if (!e) throw Error(`no ${s} ${t} in ${q.id}`); e.click(); };
    if (q.t === 'mc') tap('.opt', q.o[wrong ? 1 : 0]);
    if (q.t === 'multi') q.o.slice(wrong ? 1 : 0, q.n + (wrong ? 1 : 0)).forEach(o => tap('.opt', o));
    if (q.t === 'spot') tap('.opt', q.s[wrong ? (q.a + 1) % q.s.length : q.a]);
    if (q.t === 'order') (wrong ? [...q.o].reverse() : q.o).forEach(o => tap('.word', o));
    if (q.t === 'fill') (wrong ? q.o : q.a).forEach(o => tap('.word', o));
    if (q.t === 'match') q.p.forEach((x, i) => { tap('[data-a=left]', x[0]); tap('[data-a=right]', q.p[wrong ? (i + 1) % q.p.length : i][1]); });
    if (q.t === 'num') { const e = document.querySelector('#num'); e.value = wrong ? q.min : q.a; e.dispatchEvent(new Event('input', { bubbles: true })); }
    if (q.t === 'write') { const e = document.querySelector('#w'); e.value = q.ex; e.dispatchEvent(new Event('input', { bubbles: true })); }
    document.querySelector('[data-a=check]').click(); const fb = document.querySelector('.fb b').textContent; document.querySelector('.foot > .btn').click(); return [q.t, fb];
  }, wrong);
  const playOn = async (p, wrongFirst) => { const kinds = new Set(); while (await p.locator('.teach').count()) await p.click('.foot > .btn'); let first = wrongFirst; while (!await p.locator('.end').count()) { const [t, fb] = await solve(p, first); assert.equal(fb, first ? 'Not quite' : 'Right', t); if (t !== 'write') kinds.add(t); first = false; } return kinds; };

  const full = async () => {
  const p = await open(1360, 860);
  await p.fill('#wfocus', 'my café'); await p.click('[data-go]');
  const kinds = new Set();
  for (let i = 0; i < 24; i++) { if (i) await p.click('.hero .btn'); (await playOn(p, i % 3 === 0)).forEach(k => kinds.add(k)); if (i === 0) { await shot(p, 'end'); assert.match(await p.textContent('.end'), /5 of 6/); } await p.click('[data-a=finish]'); }
  assert.equal(kinds.size, 7); assert.match(await p.textContent('.hero h1'), /finished every lesson/); await shot(p, 'done');
  const s = () => p.evaluate(() => JSON.parse(localStorage['ai-duolingo.v1']));
  assert.equal(Object.keys((await s()).done).length, 24); assert.equal(Object.keys((await s()).q).length, 144);
  await p.waitForTimeout(1400); assert.ok(await p.evaluate(m => __store[m].xp > 300, MINE), 'synced');
  assert.equal(await p.evaluate(() => Object.keys(__store).some(k => k.startsWith('stats/'))), false, 'nothing shared unless opted in');

  await go(p, 'practise'); await p.click('[data-a=mistakes]'); await playOn(p); await p.click('[data-a=finish]');
  await p.click('[data-a=drill]'); assert.match(await p.textContent('#dlg'), /part of Pro/); await p.click('[data-a=close]');
  for (let i = 0; i < 15; i++) { await p.click('[data-a=bluff]'); await p.click('[data-a=bet][data-n="95"]'); }
  assert.match(await p.textContent('#bluff'), /today’s rounds done/); await go(p, 'learn'); await go(p, 'practise'); await shot(p, 'practise'); assert.equal(await p.locator('.cal').count(), 1);

  await go(p, 'lab'); await shot(p, 'lab'); await go(p, 'lab--c1'); await p.fill('#lab-c1', 'Write a friendly message to my café asking for the £14 refund, under 80 words');
  assert.equal(await p.locator('.checks .ok').count(), 4);
  for (let i = 0; i < 5; i++) { await p.click('[data-a=coach]'); await p.waitForSelector('.score'); }
  await shot(p, 'graded'); assert.equal(await p.locator('#labout b').filter({ hasText: 'length' }).count(), 0, 'Claude text is escaped');
  await p.click('[data-a=coach]'); assert.match(await p.textContent('#dlg'), /used today/); await p.click('[data-a=close]');
  await go(p, 'lab--library'); await p.waitForSelector('#lib details'); assert.equal(await p.locator('#lib details').count(), 30); assert.equal(await p.locator('.locked').count(), 33); await p.fill('#find', 'zzzz'); assert.match(await p.textContent('#lib'), /No prompts match/);
  await go(p, 'lab--costs'); await p.fill('#ctext', 'word '.repeat(400)); await p.waitForSelector('.cost'); assert.equal(await p.locator('.cost').count(), 12); await shot(p, 'costs');

  await go(p, 'studio--duel'); await p.fill('#t-duel-a', 'a'); await p.fill('#t-duel-b', 'b'); await p.click('[data-a=tool]'); assert.match(await p.textContent('#dlg'), /part of Ultra/); await p.click('[data-a=plan]');
  await p.click('[data-a=tool]'); await p.waitForSelector('[data-a=copyout]'); const duel = await p.textContent('#out'); assert.match(duel, /Prompt [AB] wins, 8 to 5/);
  assert.equal(duel.match(/Prompt ([AB]) wins/)[1], duel.match(/([AB]) was clearer/)[1], 'verdict names the right prompt');
  const fill = { stress: { prompt: 'Sort this' }, workflow: { chore: 'copy orders' }, research: { question: 'How many?' }, assistant: { job: 'draft' }, playbooks: { biz: 'Groomer' } };
  for (const [id, v] of Object.entries(fill)) { await go(p, 'studio--' + id); for (const k in v) await p.fill(`#t-${id}-${k}`, v[k]); if (id === 'playbooks') { await p.waitForFunction(() => document.querySelectorAll('#t-playbooks-book option').length === 7); await p.selectOption('#t-playbooks-book', 'newsletter'); } await p.click('[data-a=tool]'); await p.waitForSelector('[data-a=copyout]'); }
  assert.ok(await p.evaluate(() => __calls.at(-1).p.length > 14000 && __calls.at(-1).p.includes('Newsletter')), 'playbook text is sent');
  await p.click('[data-a=saveout]'); assert.equal(await p.evaluate(() => __saved.filename), 'marketing.md');
  await go(p, 'studio--research'); assert.equal(await p.locator('#out .src a').count(), 1, 'only web links shown'); await shot(p, 'research');
  await go(p, 'studio--tutor'); await p.fill('#say', 'quiz me'); await p.press('#say', 'Enter'); await p.waitForSelector('.msg table'); assert.ok(await p.evaluate(() => /my café/.test(__calls.at(-1).p) && /missed:\n- /.test(__calls.at(-1).p))); await shot(p, 'tutor');
  await go(p, 'studio--rehearse'); await p.fill('#t-rehearse-who', 'Boss'); await p.fill('#t-rehearse-goal', 'Raise'); await p.click('[data-a=tool]'); await p.waitForSelector('.msg h4'); await p.fill('#say', 'Hi'); await p.press('#say', 'Enter'); await p.waitForFunction(() => document.querySelectorAll('.msg').length === 3); await p.click('[data-a=review-scene]'); await p.waitForSelector('[data-a=copyout]');
  await go(p, 'studio--course'); await p.fill('#t-course-topic', 'Bike shop'); await p.click('[data-a=tool]'); await p.click('#out [data-a=own]'); await playOn(p, true); await p.click('[data-a=finish]'); await go(p, 'learn'); assert.match(await p.textContent('.own'), /Bike shop AI/);
  await go(p, 'practise'); await p.click('[data-a=drill]'); assert.ok(await p.isVisible('.stage'), 'Ultra can drill'); await p.reload(); assert.ok(await p.isVisible('.stage'), 'resumes after reload'); await p.click('[data-a=quit]'); await p.click('#dlg [data-a=finish]');
  assert.equal(await p.evaluate(() => window.__pwned), undefined, 'no script from Claude text runs');
  await p.evaluate(() => { window.__fail = 'rate_limited'; }); await go(p, 'studio--workflow'); await p.click('[data-a=tool]'); await p.waitForSelector('#out [role=alert]'); assert.match(await p.textContent('#out'), /usage limit/);

  await go(p, 'you'); await shot(p, 'you'); await p.check('#share'); await p.waitForFunction(() => __store['stats/me1']); assert.ok(!JSON.stringify(await p.evaluate(() => __store['stats/me1'])).includes('café')); await p.uncheck('#share'); await p.waitForFunction(() => !__store['stats/me1']);
  await p.click('[data-a=wipe]'); await p.click('[data-a=wipeyes]'); await p.waitForFunction(m => !__store[m], MINE); assert.equal((await p.textContent('.facts')).includes('0/24'), true);

  };
  // A second device picks up saved progress
  const small = async () => {
  const p = await open(375, 812); await p.click('[data-a=welcome]:not([data-go])'); await p.waitForTimeout(1400);
  await p.evaluate(m => { const r = __store[m]; r.xp = 777; r.updated = Date.now() + 1e6; sessionStorage.db = JSON.stringify(__store); localStorage.clear(); }, MINE); await p.reload(); await p.waitForFunction(() => document.querySelector('.chips').textContent.includes('777'));
  // Checkpoint skips a unit
  await p.click('[data-a=test][data-id=u1]'); await playOn(p); await shot(p, 'm-end'); await p.click('[data-a=finish]'); assert.equal(await p.locator('[data-id=u2l1].lens:not(:disabled)').count(), 1);
  for (const [w, h] of [[360, 740], [375, 812], [820, 1100], [1360, 860]]) { await p.setViewportSize({ width: w, height: h }); for (const v of ['learn', 'practise', 'lab', 'lab--c4', 'lab--library', 'lab--costs', 'studio', 'studio--course', 'studio--tutor', 'plans', 'you']) { await go(p, v); await p.waitForTimeout(80); await fits(p, v + w); if (w === 375) await shot(p, 'm-' + v); if (w === 1360 && v === 'plans') await shot(p, 'plans'); } }

  };
  // No Claude at all: lessons work, AI says why it can't
  const bare = async () => {
  const p = await open(1200, 800, false); await p.click('[data-go]'); await playOn(p); await p.click('[data-a=finish]'); await go(p, 'lab--c1'); await p.fill('#lab-c1', 'Write a friendly message to my café please now'); await p.click('[data-a=coach]'); await p.waitForSelector('#labout [role=alert]'); assert.match(await p.textContent('#labout'), /needs Claude/); assert.match(await p.textContent('#left'), /^5/);
  };
  await Promise.all([full(), small(), bare()]);
  assert.deepEqual(errs, []); await b.close(); console.log('e2e passed');
})().catch(e => { console.error(e); process.exit(1); });
