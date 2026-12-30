// Expressions: named mixes of the model's nine shapes, eased, with automatic blinks and lip flap on top.
export const SHAPES = ['BlinkL', 'BlinkR', 'Open', 'Round', 'Wide', 'Smile', 'BrowUp', 'BrowDown', 'Frown'];
export const MOODS = { neutral: {}, smile: { Smile: 1, BrowUp: 0.25 }, happy: { Smile: 1, BlinkL: 1, BlinkR: 1, Open: 0.35, BrowUp: 0.5, blush: 0.5 }, wink: { Smile: 0.9, BlinkL: 1, BrowUp: 0.35, blush: 0.2 }, shy: { Smile: 0.35, BrowUp: 0.45, BlinkL: 0.35, BlinkR: 0.35, blush: 1 }, surprised: { Round: 0.75, BrowUp: 1 }, cross: { BrowDown: 1, Frown: 1 }, sad: { Frown: 0.7, BrowUp: 0.55, BlinkL: 0.3, BlinkR: 0.3 }, sleepy: { BlinkL: 0.72, BlinkR: 0.72, Round: 0.15 } };
const SAY = [['Open', 0.8], ['Wide', 0.8], ['Round', 0.9], ['Open', 0.45], [null, 0], ['Wide', 0.6], ['Open', 1], ['Round', 0.6], [null, 0], [null, 0]];
export class Face {
  constructor() { this.now = Object.fromEntries([...SHAPES, 'blush'].map((n) => [n, 0])); this.blink = 9; this.next = 1.5; this.deep = this.slow = 1; }
  update(fig, t, dt, { mood, talk, custom = {}, extra = {}, lid = 0, wink = false, lids = 0 }) {
    const m = MOODS[mood] || {}, want = {}; for (const n in this.now) want[n] = Math.min(1, Math.max(m[n] || 0, extra?.[n] || 0) + (custom[n] || 0));
    if (mood === 'neutral' && !talk && fig.o?.shape?.look?.mouth?.[3] === 2) want.Round = Math.max(want.Round, 0.5);      // drawn with her lips a little open
    if (talk) { const [n, a] = SAY[Math.floor(t * 7.5) % SAY.length]; want.Open = want.Round = want.Wide = want.Frown = 0; want.Smile *= 0.35; if (n) want[n] = a; }
    for (const n of ['BlinkL', 'BlinkR']) want[n] = lids + (1 - lids) * want[n];
    const k = dt === null ? 1 : 1 - Math.exp(-dt * 18); for (const n in want) this.now[n] += (want[n] - this.now[n]) * k;
    if (dt !== null) { this.blink += dt; if (t > this.next || (wink && this.blink > 0.8)) {      // irregular: mostly 2 to 5 s apart, sometimes twice in a row, sometimes a long stare; one in eight only half closes
      const r = Math.random; this.blink = 0; this.deep = r() < 0.12 ? 0.55 : 1; this.slow = 0.9 + 0.4 * r(); this.next = t + (r() < 0.13 ? 0.38 : Math.min(9, 1.1 + 2.3 * Math.exp((r() + r() + r() - 1.5) * 1.5)) * (talk ? 0.7 : 1)); } }
    const x = this.blink / this.slow, b = dt === null ? 0 : this.deep * (x < 0.075 ? x / 0.075 : x < 0.12 ? 1 : Math.max(0, 1 - (x - 0.12) / 0.16) ** 1.4);      // shuts fast, opens slower
    for (const n of SHAPES) fig.setFace(n, n.startsWith('Blink') ? Math.max(b, this.now[n], lid) : this.now[n]); return this.now.blush;
  }
}
