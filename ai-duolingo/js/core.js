// Rules of the app with no page code, so they can be tested in Node.

export const DAY = 86400000;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };

/* ---------- plans ---------- */
export const TIERS = ['free', 'pro', 'ultra'];
// coach: Claude-graded prompts a day. bluff: Bluff rounds a day. prompts: library size. freezes: streak saves a month.
export const PLANS = {
  free:  { name: 'Free',  price: 0,     coach: 5,        bluff: 15,       prompts: 30,       freezes: 0, drill: false, studio: false },
  pro:   { name: 'Pro',   price: 5.99,  coach: 15,       bluff: 40,       prompts: Infinity, freezes: 2, drill: true,  studio: false },
  ultra: { name: 'Ultra', price: 14.99, coach: Infinity, bluff: Infinity, prompts: Infinity, freezes: 5, drill: true,  studio: true  },
};
export const atLeast = (tier, need) => TIERS.indexOf(tier) >= TIERS.indexOf(need);

export function blank() {
  return { v: 1, updated: 0, tier: 'free', goal: 30, focus: '', xp: 0, days: {}, frozen: [], froze: { month: '', used: 0 },
    done: {}, q: {}, today: { d: '', right: 0, coach: 0, bluff: 0, lessons: 0, lab: 0 }, labs: {}, bluff: { n: 0, right: 0, by: {} },
    courses: [], share: false, sound: true, welcomed: false };
}
// Anything loaded from storage goes through here, so an old or damaged save still opens.
export function revive(raw) {
  const base = blank();
  if (!raw || typeof raw !== 'object') return base;
  for (const k of Object.keys(base)) if (raw[k] !== undefined && raw[k] !== null && typeof raw[k] === typeof base[k] && Array.isArray(raw[k]) === Array.isArray(base[k])) base[k] = raw[k];
  if (!PLANS[base.tier]) base.tier = 'free';
  base.today = { ...blank().today, ...base.today };
  base.bluff = { ...blank().bluff, ...base.bluff };
  return base;
}
export function rollDay(s, d = dayKey()) { if (s.today.d !== d) s.today = { ...blank().today, d }; return s; }
export function left(s, kind, d = dayKey()) { rollDay(s, d); return Math.max(0, PLANS[s.tier][kind] - s.today[kind]); }

/* ---------- streaks ---------- */
export function addXp(s, n, d = dayKey()) { s.xp += n; s.days[d] = (s.days[d] || 0) + n; }
const lit = (s, d) => (s.days[d] || 0) > 0 || s.frozen.includes(d);
export function streak(s, d = dayKey()) {
  let at = lit(s, d) ? d : addDays(d, -1), n = 0;
  while (lit(s, at)) { if (s.days[at]) n++; at = addDays(at, -1); }
  return n;
}
// Missed days are covered only if the plan has enough freezes left this month to cover all of them.
export function applyFreezes(s, d = dayKey()) {
  const month = d.slice(0, 7);
  if (s.froze.month !== month) s.froze = { month, used: 0 };
  const have = PLANS[s.tier].freezes - s.froze.used, gap = [];
  let at = addDays(d, -1);
  while (!lit(s, at) && gap.length <= have) { gap.push(at); at = addDays(at, -1); }
  if (!gap.length || gap.length > have || !lit(s, at)) return 0;
  s.frozen.push(...gap); s.froze.used += gap.length;
  return gap.length;
}

/* ---------- spaced review (Leitner boxes) ---------- */
export const GAPS = [0, 1, 3, 7, 16, 35];
// q[id] = [box, due day, right, wrong]
export function mark(s, id, ok, d = dayKey()) {
  const [box, , r, w] = s.q[id] || [0, d, 0, 0];
  const next = ok ? Math.min(box + 1, GAPS.length - 1) : 0;
  s.q[id] = [next, addDays(d, GAPS[next]), r + (ok ? 1 : 0), w + (ok ? 0 : 1)];
}
export const due = (s, d = dayKey()) => Object.keys(s.q).filter(id => s.q[id][1] <= d).sort((a, b) => s.q[a][0] - s.q[b][0] || (s.q[a][1] < s.q[b][1] ? -1 : 1));
export function mastery(s, ids) { return ids.length ? ids.reduce((n, id) => n + (s.q[id]?.[0] || 0), 0) / (ids.length * (GAPS.length - 1)) : 0; }

/* ---------- path ---------- */
export function unlocked(s, lessons, i) { return i === 0 || !!s.done[lessons[i].id] || !!s.done[lessons[i - 1].id]; }
export const xpFor = (right, total) => 10 + right + (right === total ? 5 : 0);

/* ---------- answers ---------- */
export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function shuffleApart(list) { // for ordering questions: never start already solved
  let a = shuffle(list), n = 0;
  while (list.length > 1 && a.every((x, i) => x === list[i]) && n++ < 20) a = shuffle(list);
  return a;
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export function grade(q, ans) {
  switch (q.t) {
    case 'mc': return ans === 0;
    case 'multi': return same([...ans].sort((a, b) => a - b), Array.from({ length: q.n }, (_, i) => i));
    case 'order': return same(ans, q.o.map((_, i) => i));
    case 'match': return q.p.every((_, i) => ans[i] === i);
    case 'fill': return same(ans, q.a);
    case 'spot': return ans === q.a;
    case 'num': return Math.abs(ans - q.a) <= q.tol;
    case 'write': return checkPrompt(ans, q.need).every(c => c.ok);
  }
  return false;
}

/* ---------- prompt checker: plain rules, runs in the page, free for everyone ---------- */
const VERBS = 'write|rewrite|draft|list|compare|explain|summari[sz]e|plan|create|make|give|find|suggest|edit|shorten|cut|turn|translate|review|critique|check|outline|design|describe|help|tell|answer|sort|organi[sz]e|act|build|generate|show|argue|challenge|convince|analy[sz]e|extract|read|research|move|rename|identify|propose|brainstorm|improve|fix';
const count = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|fifty|a hundred)';
export const RULES = {
  task: { name: 'Clear task', tip: 'Start with a verb: write, compare, plan, list.', re: new RegExp(`\\b(?:${VERBS})\\b`, 'i') },
  context: { name: 'Background', tip: 'Add who it’s for or what’s going on: “I’m…”, “we have…”, “because…”.', re: /\b(?:i['’]?m|i am|i['’]ve|we['’]?re|we are|i have|we have|i want|i need|i was|i got|i gave|my|our|for (?:a|an|my|our|two|three|the|someone|people)|because|who (?:is|are|was|has|used)|she|he|they)\b/i },
  tone: { name: 'Tone', tip: 'Name the tone: friendly, firm, plain, dry.', re: /\b(?:tone|friendly|polite(?:ly)?|firm(?:ly)?|formal(?:ly)?|informal|warm(?:ly)?|casual(?:ly)?|plain|professional|kind(?:ly)?|calm(?:ly)?|dry|funny|light|serious|direct|gentle|respectful|apologetic|cheerful|sincere|human|chatty|voice)\b/i },
  length: { name: 'Length or amount', tip: 'Say how long or how many: “under 80 words”, “three options”.', re: new RegExp(`\\b${count}\\s+(?:\\w+\\s+){0,2}?(?:words?|sentences?|lines?|paragraphs?|bullets?|points?|options?|ideas?|versions?|captions?|reasons?|questions?|pages?|minutes?|examples?|items?|steps?|risks?|objections?|arguments?|things?|problems?)\\b|\\b(?:short|brief|briefly|concise|one-page|in one line)\\b`, 'i') },
  format: { name: 'Shape of the answer', tip: 'Ask for a table, bullets, a checklist, a plan by day.', re: /\b(?:table|bullets?|bullet points|checklist|list|paragraph|outline|timeline|columns?|headings?|day by day|day-by-day|step by step|numbered|json|csv|template|sections?|spreadsheet|format|schedule|itinerary|report|log)\b/i },
  limit: { name: 'A limit', tip: 'Add a rule: a budget, a date, “only…”, “don’t…”.', re: /\b(?:don['’]?t|do not|never|only|no more than|at most|under|within|without|avoid|must(?: not)?|keep|leave|limit|maximum|max|before|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b|[£$€]\s?\d/i },
  example: { name: 'An example', tip: 'Paste one or two examples of what good looks like.', re: /\b(?:for example|examples?|e\.g\.|like this|such as|here (?:are|is)|in the style of these|match (?:these|this))\b|["“][^"”]{6,}["”]/i },
  source: { name: 'Stick to a source', tip: 'Say what to rely on, and ask for the quote, page or link.', re: /\b(?:sources?|links?|cite|citations?|quote|clause|page numbers?|references?|only (?:use|the|what)|use only|using only|based (?:only )?on|from the (?:document|policy|text|notes)|if it (?:doesn['’]?t|does not|isn['’]?t)|evidence)\b/i },
  material: { name: 'Room for the material', tip: 'Mark where the document goes, e.g. [paste notes here].', re: /\[[^\]]+\]|<[^>]+>|\{[^}]+\}|"""|\b(?:below|attached|pasted?|following)\b/i },
  ask: { name: 'When to stop and ask', tip: 'Say when it must check with you first.', re: /\b(?:ask(?: me| us)?|check with me|stop and|confirm|approval|approve|before you (?:delete|send|move|buy|pay|book)|let me know|flag)\b/i },
};
export function checkPrompt(text, need) {
  const t = String(text || '').trim(), words = t ? t.split(/\s+/).length : 0;
  return need.map(id => ({ id, name: RULES[id].name, tip: RULES[id].tip, ok: words >= 6 && RULES[id].re.test(t) }));
}

/* ---------- lessons written by Claude: keep only questions that are well formed ---------- */
export function cleanCourse(raw) {
  const str = (x, n = 400) => typeof x === 'string' && x.trim() ? x.trim().slice(0, n) : '';
  const list = (x, n) => Array.isArray(x) ? x.map(y => str(y, 240)).filter(Boolean).slice(0, n) : [];
  const lessons = (Array.isArray(raw?.lessons) ? raw.lessons : []).slice(0, 5).map(l => ({
    name: str(l?.name, 60), teach: list(l?.teach, 3),
    qs: (Array.isArray(l?.questions) ? l.questions : []).slice(0, 8).map(q => {
      const base = { q: str(q?.q), w: str(q?.why) }, o = list(q?.options, 6);
      if (!base.q || new Set(o).size !== o.length) return null;
      if (q.type === 'choice' && o.length >= 3) return { t: 'mc', ...base, o };
      if (q.type === 'several' && o.length >= 4 && q.correct >= 2 && q.correct < o.length) return { t: 'multi', n: Math.floor(q.correct), ...base, o };
      if (q.type === 'order' && o.length >= 3) return { t: 'order', ...base, o };
      return null;
    }).filter(Boolean),
  })).filter(l => l.name && l.qs.length >= 2);
  return lessons.length ? { name: str(raw.name, 70) || 'My course', lessons } : null;
}

/* ---------- numbers ---------- */
export const tokensFor = text => Math.ceil(String(text).trim().length / 4);
export const costFor = (m, tin, tout, runs) => (tin * m.in + tout * m.out) / 1e6 * runs;
// How well your confidence matches your results, from the Bluff game. by = {50:[n,right], 75:…, 95:…}
export function calibration(by) {
  const rows = Object.entries(by).filter(([, [n]]) => n >= 4).map(([c, [n, r]]) => ({ said: +c, got: Math.round(r / n * 100), n }));
  if (!rows.length) return null;
  const total = rows.reduce((a, r) => a + r.n, 0);
  return { rows, gap: Math.round(rows.reduce((a, r) => a + (r.said - r.got) * r.n, 0) / total) };
}
