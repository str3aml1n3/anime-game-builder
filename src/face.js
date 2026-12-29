// Expressions: named mixes of the model's nine shapes, eased, with automatic blinks and lip flap on top.
export const SHAPES = ['BlinkL', 'BlinkR', 'Open', 'Round', 'Wide', 'Smile', 'BrowUp', 'BrowDown', 'Frown'];
export const MOODS = { neutral: {}, smile: { Smile: 1, BrowUp: 0.25 }, happy: { Smile: 1, BlinkL: 1, BlinkR: 1, Open: 0.35, BrowUp: 0.5, blush: 0.5 }, wink: { Smile: 0.9, BlinkL: 1, BrowUp: 0.35, blush: 0.2 }, shy: { Smile: 0.35, BrowUp: 0.45, BlinkL: 0.35, BlinkR: 0.35, blush: 1 }, surprised: { Round: 0.75, BrowUp: 1 }, cross: { BrowDown: 1, Frown: 1 }, sad: { Frown: 0.7, BrowUp: 0.55, BlinkL: 0.3, BlinkR: 0.3 }, sleepy: { BlinkL: 0.72, BlinkR: 0.72, Round: 0.15 } };
const SAY = [['Open', 0.8], ['Wide', 0.8], ['Round', 0.9], ['Open', 0.45], [null, 0], ['Wide', 0.6], ['Open', 1], ['Round', 0.6], [null, 0], [null, 0]];
export class Face {
  constructor() { this.now = Object.fromEntries([...SHAPES, 'blush'].map((n) => [n, 0])); this.blink = 9; this.next = 1.5; }
  update(fig, t, dt, { mood, talk, custom = {}, extra = {}, lid = 0, wink = false, lids = 0 }) {
    const m = MOODS[mood] || {}, want = {}; for (const n in this.now) want[n] = Math.min(1, Math.max(m[n] || 0, extra?.[n] || 0) + (custom[n] || 0));
    if (talk) { const [n, a] = SAY[Math.floor(t * 7.5) % SAY.length]; want.Open = want.Round = want.Wide = want.Frown = 0; want.Smile *= 0.35; if (n) want[n] = a; }
    for (const n of ['BlinkL', 'BlinkR']) want[n] = lids + (1 - lids) * want[n];
    const k = dt === null ? 1 : 1 - Math.exp(-dt * 18); for (const n in want) this.now[n] += (want[n] - this.now[n]) * k;
    if (dt !== null) { this.blink += dt; if (t > this.next || (wink && this.blink > 0.8)) { this.blink = 0; this.next = t + (Math.random() < 0.14 ? 0.32 : 2.0 + Math.random() * 3.8); } }
    const x = this.blink, b = x < 0.07 ? x / 0.07 : x < 0.12 ? 1 : Math.max(0, 1 - (x - 0.12) / 0.13);
    for (const n of SHAPES) fig.setFace(n, n.startsWith('Blink') ? Math.max(b, this.now[n], lid) : this.now[n]); return this.now.blush;
  }
}
