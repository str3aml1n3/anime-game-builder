// A character is a flat list of settings; presets only name what differs from Mira.
export const MIRA = {
  name: 'Mira', height: 166, head: 1, neck: 1, shoulders: 1, torso: 1, bust: 1, waist: 1, hips: 1, arms: 1, armWidth: 1, hands: 1, legs_: 1, thighs: 1, calves: 1, feet: 1, eyes: 1, jaw: 1,
  back: 'hers', fringe: 'hers', hairLength: 1, hairVolume: 1, hairColor: '#7f50b3', hairTip: '#7f50b3', eyeColor: '#9e66bd', skin: '#fee6dd',
  top: 'hers', topColor: '#f6f6fb', bottom: 'skirt', bottomColor: '#5c2ea6', skirtLength: 1, skirtFlare: 1, frill: true, legs: 'boots', legColor: '#2c2546', shoeColor: '#52248f', gloves: true, bow: true, braces: true, crown: true, main: '#52248f', second: '#ffffff', gold: '#d9a63d',
};
export const PRESETS = {
  Mira: {},
  'Mira, day off': { name: 'Mira', back: 'ponytail', top: 'sweater', topColor: '#efe6f7', bottom: 'skirt', bottomColor: '#4a3f63', skirtLength: 1.1, frill: false, legs: 'thighsocks', legColor: '#2c2546', shoeColor: '#5a3a2c', gloves: false, bow: false, crown: false },
  Runner: { name: 'Runner', height: 170, back: 'ponytail', fringe: 'swept', hairLength: 0.85, hairColor: '#e8743b', hairTip: '#f2a14e', eyeColor: '#3f9a6b', skin: '#f6d3bd', bust: 0.85, waist: 1.02, hips: 0.95, legs_: 1.05, thighs: 0.96, top: 'crop', topColor: '#20303f', bottom: 'shorts', bottomColor: '#20303f', legs: 'kneesocks', legColor: '#f4f4f0', shoeColor: '#e24b3b', main: '#e24b3b', gold: '#f3c34a', gloves: false, bow: false, crown: false },
  Barista: { name: 'Barista', height: 163, back: 'bob', fringe: 'blunt', hairColor: '#4a2f2a', hairTip: '#7a4a38', eyeColor: '#b5762f', skin: '#eac3a6', bust: 0.9, top: 'tee', topColor: '#f2ead9', bottom: 'trousers', bottomColor: '#2f4a42', legs: 'bare', shoeColor: '#3a2a22', main: '#2f4a42', gloves: false, bow: true, crown: false },
  Skater: { name: 'Skater', height: 168, back: 'twintails', fringe: 'curtain', hairColor: '#3fb0ac', hairTip: '#f28ab0', eyeColor: '#d2457a', skin: '#fbdccd', bust: 0.88, hips: 0.97, top: 'tee', topColor: '#26242e', bottom: 'shorts', bottomColor: '#6d7f99', legs: 'tights', legColor: '#3a3646', shoeColor: '#f2ede4', main: '#f28ab0', gloves: false, bow: false, crown: false },
  Librarian: { name: 'Librarian', height: 172, back: 'braid', fringe: 'curtain', hairColor: '#d9c38c', hairTip: '#c49a5c', eyeColor: '#4b78b8', skin: '#fde4d6', waist: 0.97, top: 'sweater', topColor: '#7b2f3d', bottom: 'long', bottomColor: '#3b3a4f', frill: false, legs: 'tights', legColor: '#2a2530', shoeColor: '#2f201b', main: '#e9dcc0', gold: '#c99a3a', gloves: false, bow: false, crown: false },
};
export const preset = (n) => ({ ...MIRA, ...PRESETS[n] });
const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
export function surprise() {
  const r = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], h = Math.random(), k = (h + pick([0.08, 0.42, 0.5, 0.58])) % 1, hair = hex(h, r(0.25, 0.7), r(0.35, 0.72)), cloth = hex(k, r(0.3, 0.6), r(0.25, 0.5));
  const top = pick(['hers', 'crop', 'tee', 'sweater', 'bodysuit']); return { ...MIRA, name: 'New girl', height: Math.round(r(158, 178)), head: r(0.96, 1.05), shoulders: r(0.95, 1.05), bust: r(0.78, 1.05), waist: r(0.96, 1.06), hips: r(0.93, 1.06), legs_: r(0.97, 1.08), eyes: r(0.95, 1.1),
    back: pick(['hers', 'bob', 'ponytail', 'twintails', 'wavy', 'braid', 'buns']), fringe: pick(['hers', 'blunt', 'swept', 'curtain']), hairLength: r(0.75, 1.15), hairVolume: r(0.9, 1.15), hairColor: hair, hairTip: Math.random() < 0.4 ? hex((h + 0.1) % 1, 0.6, 0.65) : hair, eyeColor: hex(Math.random(), 0.5, 0.5), skin: pick(['#fee6dd', '#fbdccd', '#f1cdb4', '#d9a583', '#a8714f', '#7d4e36']),
    top, topColor: hex(k, r(0.1, 0.5), pick([0.2, 0.9, 0.93])), bottom: pick(['skirt', 'long', 'shorts', 'trousers']), bottomColor: cloth, frill: Math.random() < 0.3, legs: pick(['boots', 'knee', 'thighsocks', 'kneesocks', 'tights', 'bare']), legColor: pick(['#24222c', '#f4f2ee', cloth]), shoeColor: pick(['#2a211e', '#f0ece4', cloth]), main: cloth, gold: pick(['#d9a63d', '#c9ccd6', '#e0947a']), gloves: top === 'hers' && Math.random() < 0.6, bow: Math.random() < 0.4, crown: Math.random() < 0.15 };
}
