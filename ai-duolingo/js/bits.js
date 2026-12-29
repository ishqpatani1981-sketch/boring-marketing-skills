// Small shared pieces: escaping, icons, the Flint character, light Markdown, sound.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const P = {
  path: 'M5 19c6 0 2-7 7-7s1-7 7-7M5 19h.01M19 5h.01', repeat: 'M4 11a7.5 7.5 0 0 1 13-4l2 2M19 4v5h-5M20 13a7.5 7.5 0 0 1-13 4l-2-2M5 20v-5h5',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 14h8', studio: 'M4 20l9-9M14 4l1.2 2.8L18 8l-2.8 1.2L14 12l-1.2-2.8L10 8l2.8-1.2zM19 14l.7 1.6 1.6.7-1.6.7L19 18.6l-.7-1.6-1.6-.7 1.6-.7z',
  tiers: 'M4 6h4v4H4zM11 8h9M4 14h4v4H4zM11 16h6', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-4 0-6 2-9.5z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9L3.5 9.7l5.9-.8z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', send: 'M4 12l16-8-5 16-3-7z', skip: 'M5 5l8 7-8 7zM17 5v14',
};
export const icon = (n, s = 22) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

let n = 0;
// Flint is a chip of ribbed glass. The ribs show the unit's colours, offset strip by strip.
export function flint(hue, mood = 'calm', size = 120) {
  const id = 'f' + n++, off = [6, -4, 8, -6, 5, -8, 4];
  const ribs = off.map((d, i) => { const x = 10 + i * 14.3; return `<g transform="translate(${x} 0)"><rect width="14.6" height="120" fill="${hue[0]}"/><circle cx="${28 - i * 6 + d}" cy="92" r="34" fill="${hue[1]}"/><circle cx="${40 - i * 9 - d}" cy="24" r="24" fill="${hue[2]}"/><rect width="2.6" height="120" fill="#fff" opacity=".5"/><rect x="11.6" width="3" height="120" fill="#0c1234" opacity=".14"/></g>`; });
  const clips = off.map((_, i) => `<clipPath id="${id}c${i}"><rect x="${10 + i * 14.3}" y="0" width="14.7" height="120"/></clipPath>`).join('');
  const mouth = { calm: 'M50 76q10 7 20 0', happy: 'M46 73q14 18 28 0z', oops: 'M51 80q9-8 18 0', think: 'M53 78h12' }[mood];
  const look = mood === 'think' ? [2, -4] : mood === 'oops' ? [0, 3] : [1, 0];
  return `<svg class="flint ${mood}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Flint, your guide"><defs>${clips}<clipPath id="${id}"><path d="M34 11 82 8q14 0 19 13l9 38q2 12-6 22l-20 24q-7 7-18 7H42q-11 0-17-8L11 78q-5-9-2-20l9-35q4-11 16-12z"/></clipPath></defs>
<g clip-path="url(#${id})">${ribs.map((r, i) => `<g clip-path="url(#${id}c${i})">${r}</g>`).join('')}<path d="M20 34q8-18 28-19" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".85"/></g>
<path d="M34 11 82 8q14 0 19 13l9 38q2 12-6 22l-20 24q-7 7-18 7H42q-11 0-17-8L11 78q-5-9-2-20l9-35q4-11 16-12z" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/>
<g><circle cx="44" cy="54" r="11.5" fill="#fff"/><circle cx="76" cy="54" r="11.5" fill="#fff"/><circle cx="${45 + look[0]}" cy="${55 + look[1]}" r="5.8" fill="#10162f"/><circle cx="${75 + look[0]}" cy="${55 + look[1]}" r="5.8" fill="#10162f"/></g>
<path d="${mouth}" fill="${mood === 'happy' ? '#10162f' : 'none'}" stroke="#10162f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// Escapes first, then allows a few marks, so nothing Claude or a learner writes can become markup.
export function md(text) {
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\s][^*]*)\*(?=\W|$)/g, '$1<i>$2</i>');
  const out = []; let list = '', code = null, table = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = ''; } if (table) { out.push(`<div class="scroll"><table>${table.map((r, i) => `<tr>${r.map(c => i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('')}</tr>`).join('')}</table></div>`); table = null; } };
  for (const line of String(text).split('\n')) {
    if (/^\s*```/.test(line)) { if (code === null) { close(); code = []; } else { out.push(`<pre>${esc(code.join('\n'))}</pre>`); code = null; } continue; }
    if (code !== null) { code.push(line); continue; }
    let m;
    if (/^\s*\|.*\|\s*$/.test(line)) { if (list) close(); const cells = line.trim().slice(1, -1).split('|').map(c => c.trim()); if (!cells.every(c => /^:?-+:?$/.test(c))) (table ??= []).push(cells); }
    else if (m = line.match(/^#{1,6}\s+(.*)/)) { close(); out.push(`<h4>${inline(m[1])}</h4>`); }
    else if (m = line.match(/^\s*[-*•]\s+(.*)/)) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (m = line.match(/^\s*(\d+)[.)]\s+(.*)/)) { if (list !== 'ol') { close(); out.push(`<ol start="${m[1]}">`); list = 'ol'; } out.push(`<li>${inline(m[2])}</li>`); }
    else if (/^\s*(-{3,})?\s*$/.test(line)) { if (!list) close(); }
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  }
  close(); if (code) out.push(`<pre>${esc(code.join('\n'))}</pre>`);
  return out.join('');
}

let ac;
export function ting(kind, on) {
  if (!on) return;
  try {
    ac ??= new AudioContext(); const t = ac.currentTime;
    // Struck glass: a few bright partials that die away at different speeds.
    for (const [i, f] of ({ right: [1318, 1760], wrong: [330, 294], done: [1046, 1318, 1568, 2093] }[kind]).entries()) for (const [r, v] of [[1, .08], [2.76, .025]]) {
      const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .09;
      o.frequency.value = f * r; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .005); g.gain.exponentialRampToValueAtTime(.01, s + .7 / r);
      o.connect(g).connect(ac.destination); o.start(s); o.stop(s + .8);
    }
  } catch { /* no sound available */ }
}
