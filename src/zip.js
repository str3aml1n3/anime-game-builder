// One file in a zip, stored as it is. The hosted page may only save certain kinds of files; .glb and .vrm are not among them, .zip is.
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function zip(name, data) {
  const file = new TextEncoder().encode(name), n = file.length, size = data.length; let c = -1; for (let i = 0; i < size; i++) c = T[(c ^ data[i]) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
  const part = (len, sig, at) => { const b = new Uint8Array(len), v = new DataView(b.buffer); v.setUint32(0, sig, true); for (const [o, x, wide] of at) wide ? v.setUint32(o, x, true) : v.setUint16(o, x, true); return b; };
  const same = (o) => [[o, 20], [o + 2, 0x800], [o + 8, 0x21], [o + 10, c, 1], [o + 14, size, 1], [o + 18, size, 1], [o + 22, n]];      // version, UTF-8 name, 1 January 1980, checksum, sizes, length of the name
  return new Blob([part(30, 0x04034b50, same(4)), file, data, part(46, 0x02014b50, [[4, 20], ...same(6)]), file, part(22, 0x06054b50, [[8, 1], [10, 1], [12, 46 + n, 1], [16, 30 + n + size, 1]])], { type: 'application/zip' });
}
