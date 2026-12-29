// The backdrop: flat shapes seen through ribbed (reeded) glass. Each rib is a small lens,
// so it shows a wide slice of the scene squeezed into a narrow strip.
const cv = document.getElementById('glass'), cx = cv.getContext('2d');
const scene = document.createElement('canvas'), sx = scene.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let W = 0, H = 0, hue = ['#5db4f0', '#ff5b35', '#ffc531', '#1b3fe0'], from = hue, t = 1, raf = 0, shift = 0;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k))})`; };

function paint() {
  const e = 1 - (1 - t) ** 3, c = i => mix(from[i], hue[i], e), m = Math.max(W, H), d = shift + (1 - e) * .12;
  sx.fillStyle = c(0); sx.fillRect(0, 0, W, H);
  const disc = (x, y, r, i, a0 = 0, a1 = Math.PI * 2) => { sx.fillStyle = c(i); sx.beginPath(); sx.arc(x, y, r, a0, a1); sx.fill(); };
  disc(W * .1, H * (.94 - d), m * .3, 1);
  disc(W * (.88 + d * .4), H * .16, m * .24, 2);
  disc(W * .97, H * (1.02 - d * .6), m * .26, 3);
  disc(W * (.34 - d * .3), H * .1, m * .11, 3, 0, Math.PI);
  disc(W * .62, H * (.7 + d * .5), m * .09, 2);
  const s = Math.max(22, Math.min(38, W / 36)), k = 2.6;
  cx.clearRect(0, 0, W, H);
  for (let x = 0; x < W; x += s) {
    const w = s * k, from = Math.max(0, Math.min(W - w, x + s / 2 - w / 2));
    cx.drawImage(scene, from, 0, w, H, x, 0, s + .5, H);
    const g = cx.createLinearGradient(x, 0, x + s, 0);
    g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(.1, 'rgba(255,255,255,.1)');
    g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(12,18,52,.17)');
    cx.fillStyle = g; cx.fillRect(x, 0, s + .5, H);
  }
}
function size() {
  W = innerWidth; H = innerHeight;
  const r = Math.min(devicePixelRatio || 1, 2);
  for (const [c, x] of [[cv, cx], [scene, sx]]) { c.width = W * r; c.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); }
  // drawImage reads the scene in device pixels, so scale the source with it
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  cx.drawImage = (im, a, b, c, d, e, f, g, h) => draw.call(cx, im, a * r, b * r, c * r, d * r, e, f, g, h);
  paint();
}
export function setHue(next, move = 0) {
  if (next.join() === hue.join() && !move) return;
  from = t >= 1 ? hue : from; hue = next; shift = (shift + move) % .3;
  if (still.matches) { t = 1; paint(); return; }
  cancelAnimationFrame(raf); const t0 = performance.now();
  const step = now => { t = Math.min(1, (now - t0) / 800); paint(); if (t < 1) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
}
addEventListener('resize', size); size();
