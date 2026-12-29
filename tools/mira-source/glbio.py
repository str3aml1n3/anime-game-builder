"""Minimal GLB/VRM reader-writer: json + one binary buffer, accessors as numpy arrays."""
import json, struct
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, path):
        b = open(path, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        self.j = json.loads(b[20:20 + n])
        o = 20 + n
        m = struct.unpack('<I', b[o:o + 4])[0]
        self.bin = bytearray(b[o + 8:o + 8 + m])

    def acc(self, i):
        a = self.j['accessors'][i]
        bv = self.j['bufferViews'][a['bufferView']]
        dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride', 0) or dt.itemsize * k
        raw = np.frombuffer(self.bin, np.uint8, count=stride * (a['count'] - 1) + dt.itemsize * k, offset=off)
        if stride == dt.itemsize * k:
            out = raw.view(dt).reshape(a['count'], k)
        else:
            out = np.lib.stride_tricks.as_strided(raw, (a['count'], dt.itemsize * k), (stride, 1)).copy().view(dt).reshape(a['count'], k)
        return out.copy()

    def set_acc(self, i, arr):
        """Overwrite accessor i in place (same count/type), updating min/max."""
        a = self.j['accessors'][i]
        bv = self.j['bufferViews'][a['bufferView']]
        dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]
        arr = np.ascontiguousarray(arr, dt).reshape(a['count'], k)
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride', 0) or dt.itemsize * k
        for r in range(a['count']) if stride != dt.itemsize * k else []:
            self.bin[off + r * stride: off + r * stride + dt.itemsize * k] = arr[r].tobytes()
        if stride == dt.itemsize * k:
            self.bin[off:off + arr.nbytes] = arr.tobytes()
        if 'min' in a:
            a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()

    def add_acc(self, arr, ctype=5126, typ='VEC3', target=None):
        """Append a new accessor (own bufferView) and return its index."""
        arr = np.ascontiguousarray(arr, CT[ctype])
        while len(self.bin) % 4: self.bin.append(0)
        bv = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': arr.nbytes}
        if target: bv['target'] = target
        self.bin += arr.tobytes()
        self.j['bufferViews'].append(bv)
        a = {'bufferView': len(self.j['bufferViews']) - 1, 'componentType': ctype, 'count': len(arr) if arr.ndim > 1 or typ == 'SCALAR' else 1, 'type': typ}
        if typ == 'VEC3' and ctype == 5126:
            a['min'] = arr.reshape(-1, 3).min(0).tolist(); a['max'] = arr.reshape(-1, 3).max(0).tolist()
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def add_image(self, data, mime='image/png'):
        while len(self.bin) % 4: self.bin.append(0)
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)})
        self.bin += data
        self.j.setdefault('images', []).append({'bufferView': len(self.j['bufferViews']) - 1, 'mimeType': mime})
        return len(self.j['images']) - 1

    def image_bytes(self, i):
        im = self.j['images'][i]; bv = self.j['bufferViews'][im['bufferView']]
        o = bv.get('byteOffset', 0)
        return bytes(self.bin[o:o + bv['byteLength']]), im.get('mimeType')

    def set_image(self, i, data, mime='image/png'):
        """Replace image i with new bytes (appended; the old bytes stay as dead space)."""
        while len(self.bin) % 4: self.bin.append(0)
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)})
        self.bin += data
        self.j['images'][i] = {'bufferView': len(self.j['bufferViews']) - 1, 'mimeType': mime, 'name': self.j['images'][i].get('name', '')}

    def compact(self):
        """Drop unused images/textures and every byte no accessor or image points at."""
        j = self.j
        used_tex = set()
        def walk(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    if k == 'index' and isinstance(v, int) and ('texCoord' in o or len(o) <= 3): used_tex.add(v)
                    else: walk(v)
            elif isinstance(o, list):
                for v in o: walk(v)
        used_mat = {p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p}
        walk([m for i, m in enumerate(j.get('materials', [])) if i in used_mat])
        # VRM 0.x keeps texture indices in materialProperties.textureProperties too (matched by name)
        names = {j['materials'][i]['name'] for i in used_mat}
        for mp in j.get('extensions', {}).get('VRM', {}).get('materialProperties', []):
            if mp.get('name') in names: used_tex.update(mp.get('textureProperties', {}).values())
        th = j.get('extensions', {}).get('VRM', {}).get('meta', {}).get('texture')
        if th is not None: used_tex.add(th)
        used_img = {j['textures'][t]['source'] for t in used_tex if t < len(j.get('textures', []))}
        # keep texture/image indices stable (VRM refs are indices): blank unused images to 1 px
        blank = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
                              '1f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5ad0000000049454e44ae426082')
        for i in range(len(j.get('images', []))):
            if i not in used_img: self.set_image(i, blank)
        views = sorted({a['bufferView'] for a in j['accessors'] if 'bufferView' in a} |
                       {im['bufferView'] for im in j.get('images', []) if 'bufferView' in im} |
                       {a['sparse'][k]['bufferView'] for a in j['accessors'] if 'sparse' in a for k in ('indices', 'values')})
        remap = {}; nb = bytearray(); nv = []
        for old in views:
            bv = dict(j['bufferViews'][old]); o = bv.get('byteOffset', 0)
            while len(nb) % 4: nb.append(0)
            data = self.bin[o:o + bv['byteLength']]; bv['byteOffset'] = len(nb); nb += data
            remap[old] = len(nv); nv.append(bv)
        for a in j['accessors']:
            if 'bufferView' in a: a['bufferView'] = remap[a['bufferView']]
            if 'sparse' in a:
                for k in ('indices', 'values'): a['sparse'][k]['bufferView'] = remap[a['sparse'][k]['bufferView']]
        for im in j.get('images', []):
            if 'bufferView' in im: im['bufferView'] = remap[im['bufferView']]
        j['bufferViews'] = nv; self.bin = nb

    def save(self, path):
        while len(self.bin) % 4: self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942)); f.write(self.bin)

    # skeleton helpers (assumes rest nodes without rotation/scale, as VRoid exports)
    def parents(self):
        p = {}
        for i, nd in enumerate(self.j['nodes']):
            for c in nd.get('children', []): p[c] = i
        return p

    def world_pos(self):
        p = self.parents(); out = {}
        for i in range(len(self.j['nodes'])):
            v = np.zeros(3); k = i
            while k is not None:
                v += np.array(self.j['nodes'][k].get('translation', [0, 0, 0])); k = p.get(k)
            out[i] = v
        return out

    def node(self, name):
        return next(i for i, n in enumerate(self.j['nodes']) if n.get('name') == name)
