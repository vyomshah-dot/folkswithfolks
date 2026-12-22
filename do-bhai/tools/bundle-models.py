"""Pack game/models3d/*.glb into game/models3d.js (base64) so the 3D cameras work from file:// (exe, APK) too."""
import base64, os, json, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game')
src = os.path.join(root, 'models3d'); out = {}
for f in sorted(os.listdir(src)):
    if f.endswith('.glb'): out[f[:-4]] = base64.b64encode(open(os.path.join(src, f), 'rb').read()).decode()
open(os.path.join(root, 'models3d.js'), 'w').write('window.GLB3D=' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(out), 'models,', os.path.getsize(os.path.join(root, 'models3d.js')) // 1024, 'KB')
