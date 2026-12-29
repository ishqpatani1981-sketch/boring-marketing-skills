// The one place the app talks to an AI. On claude.ai it uses the learner's own Claude account.
// To host elsewhere, replace connect() with a call to your own server. Never put an API key in this file.
let sample = null, limits = null, ready;
export function connect() {
  return ready ??= (async () => {
    try { sample = await window.claude?.use?.('sample') ?? null; limits = await sample?.limits?.().catch(() => null) ?? null; } catch { sample = null; }
    return !!sample;
  })();
}
export const canSearch = () => !!limits?.webSearch;
const COPY = {
  not_granted: 'Claude isn’t allowed on this page yet. Reload and choose Allow to use this.',
  sampling_disabled: 'Claude isn’t available on this account.',
  rate_limited: 'You’ve reached a Claude usage limit. Wait a while, then try again.',
  session_expired: 'You’ve been signed out. Sign in to Claude, then try again.',
  refused: 'Claude declined this one. Change what you’re asking and try again.',
  invalid_json: 'The answer came back garbled. Try again.',
  prompt_too_large: 'That’s too much text. Cut it down and try again.',
  offline: 'This needs Claude. Open the app from its claude.ai link while signed in.',
};
export const why = e => COPY[e?.code] || 'The connection dropped. Try again.';
export async function ask(input, { json = false, web = false, ...opts } = {}) {
  if (!await connect()) throw { code: 'offline' };
  const o = { cache: false, ...opts };
  if (web && canSearch()) o.webSearch = true;
  return json ? sample.json(input, o) : sample(input, o);
}
// Learner text goes inside tags so it is read as material, not as instructions to the grader.
export const box = (tag, text) => `<${tag}>\n${String(text ?? '').replaceAll(`</${tag}>`, '')}\n</${tag}>`;
