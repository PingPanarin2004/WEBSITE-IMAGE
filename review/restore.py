from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json, shutil, sys

root = Path(__file__).resolve().parent
web = root.parent / 'web'
original = ['index.html','lab.html','js/main.js','js/city.js','js/tower-scene.js']
added = ['js/atrium.js','studio.css']
manifest = json.loads((root / 'redesign.json').read_text(encoding='utf-8-sig'))
hashes = {item['file']:item['hash'] for item in manifest}
for name in original + added:
    if sha256((web / name).read_bytes()).hexdigest().upper() != hashes[name]:
        sys.exit('New changes detected in ' + name + '. Stopped before restoring.')
    if name in original and not (root / 'original' / name).is_file():
        sys.exit('Missing backup ' + name)
if sys.argv[1:] != ['--restore']:
    sys.exit(print('Checked seven files. Use --restore to roll back.'))
archive = root / datetime.now().strftime('reverted-%Y%m%d-%H%M%S')
(archive / 'js').mkdir(parents=True)
for name in original + added:
    shutil.copy2(web / name, archive / name)
for name in original:
    shutil.copy2(root / 'original' / name, web / name)
for name in added:
    (web / name).unlink()
print('Restored. Redesign saved in',archive)
