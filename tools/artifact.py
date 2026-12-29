"""Copy of the page for a claude.ai artifact: the model goes as base64 lines in .json parts, since that host may refuse .glb.
   python3 tools/artifact.py <out folder>   (the folder is replaced)"""
import base64, json, shutil, sys
from pathlib import Path
root, out = Path(__file__).resolve().parent.parent, Path(sys.argv[1]).resolve()
assert out != root and root not in out.parents, 'pick a folder outside the repository'
if out.exists():
    assert (out / 'index.html').exists() or not any(out.iterdir()), f'{out} is not an earlier copy'
    shutil.rmtree(out)
for d in ('css', 'src', 'vendor'): shutil.copytree(root / d, out / d)
page = (root / 'index.html').read_text(); assert '<html' in page
(out / 'index.html').write_text(page.replace('<html', '<html data-model="parts"', 1))
for f in out.glob('vendor/**/*.bin'):      # small binary files, for the same reason
    b = base64.b64encode(f.read_bytes()).decode(); (f.parent / (f.name + '.json')).write_text(json.dumps([b[k:k + 65536] for k in range(0, len(b), 65536)], indent=0)); f.unlink()
models = out / 'assets/models'; models.mkdir(parents=True); LINE, PART = 48 * 1024, 48 * 1024 * 60
for f in (root / 'assets/models').glob('*.glb'):
    data = f.read_bytes(); count = -(-len(data) // PART)
    for i in range(count):
        part = data[i * PART:(i + 1) * PART]
        lines = [base64.b64encode(part[k:k + LINE]).decode() for k in range(0, len(part), LINE)]
        (models / f'{f.name}.{i}.json').write_text(json.dumps([count, *lines], indent=0))
