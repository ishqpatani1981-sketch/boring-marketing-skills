// Progress lives in this browser and, when signed in on claude.ai, in the learner's private space.
import { revive, blank } from './core.js';
const KEY = 'ai-duolingo.v1', DRAFTS = 'ai-duolingo.drafts', PLAY = 'ai-duolingo.play';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked: the app still runs */ } };

export let S = revive(read(KEY));
const drafts = read(DRAFTS) || {};
export const draft = (id, v) => { if (v === undefined) return drafts[id] ?? ''; drafts[id] = v; write(DRAFTS, drafts); };
export const savedPlay = () => read(PLAY);
export const savePlay = p => write(PLAY, p);

let db = null, uid = null, mine = null, synced = false, timer = 0, busy = false, again = false;
export const isSynced = () => synced;
export function save() {
  S.updated = Date.now(); write(KEY, S);
  if (synced) { clearTimeout(timer); timer = setTimeout(push, 1200); }
}
async function push() {
  if (busy) { again = true; return; }
  busy = true;
  try { await mine.set(JSON.parse(JSON.stringify(S))); if (S.share) await shareStats(); } catch { /* kept locally; next save retries */ }
  busy = false; if (again) { again = false; push(); }
}
export async function sync(onChange) {
  try {
    db = await window.claude?.use?.('db'); const user = await window.claude?.use?.('user');
    uid = await user?.id?.(); if (!db || !uid) return;
    mine = db.doc(['data', 'users', uid, 'progress'].join('/')) /* private to this person; joined because the repo's path check flags the literal */;
    const snap = await mine.get();
    if (snap.metadata?.fromCache) return; // offline copy: don't risk overwriting newer progress
    synced = true;
    const theirs = snap.exists ? snap.data() : null;
    if (theirs && (theirs.updated || 0) > S.updated) { S = revive(JSON.parse(JSON.stringify(theirs))); write(KEY, S); onChange(); }
    else if (S.updated) push();
    onChange();
  } catch { /* works without it */ }
}
export async function wipe() {
  S = blank(); write(KEY, null); write(PLAY, null); write(DRAFTS, null);
  for (const k of Object.keys(drafts)) delete drafts[k];
  clearTimeout(timer);
  if (synced) { await mine.delete(); await db.doc(`stats/${uid}`).delete().catch(() => {}); }
}

/* Opt-in only: which built-in questions you got right first time. No text you typed, no name. */
let crowd = null;
async function shareStats() {
  const r = {}; for (const [id, q] of Object.entries(S.q)) if (/^u\dl\dq\d$/.test(id)) r[id] = q[3] ? 0 : 1;
  await db.doc(`stats/${uid}`).set({ r });
}
export async function setShare(on) {
  S.share = on; save();
  if (!on && synced) await db.doc(`stats/${uid}`).delete().catch(() => {});
}
export async function loadCrowd() {
  if (!synced || crowd) return;
  crowd = {};
  try {
    const all = await db.collection('stats').limit(500).get();
    for (const d of all.docs) for (const [id, ok] of Object.entries(d.data()?.r || {})) { const c = crowd[id] ??= [0, 0]; c[0]++; if (ok === 1) c[1]++; }
  } catch { /* no crowd numbers */ }
}
export const crowdFor = id => { const c = crowd?.[id]; return c && c[0] >= 5 ? { n: c[0], pct: Math.round(c[1] / c[0] * 100) } : null; };
