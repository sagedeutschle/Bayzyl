"""Test the packaged catalog and locked runtime after npm ci in showcase/server."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest


class CatalogLayerTest(unittest.TestCase):
    def test_public_catalog_is_packaged_exactly(self):
        default = Path(__file__).resolve().parents[1] / 'deploy/push-overlay.py'
        packager = Path(os.environ.get('DEPLOY_PACKAGER', default))
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'site').mkdir()
            (root / 'site/index.html').write_text('<!doctype html><title>fixture</title>')
            (root / 'server.js').write_text('// fixture')
            server = default.parents[2] / 'server'
            for name in ('package.json', 'package-lock.json'):
                shutil.copyfile(server / name, root / name)
            module = root / 'node_modules/ws'
            shutil.copytree(server / 'node_modules/ws', module)
            (module.parent / 'unrelated.json').write_text('never publish')
            (module / '.npmrc').write_text('never publish')
            (root / 'data').mkdir()
            payload = json.dumps({'schemaVersion': 1, 'projects': [{'id': 'fixture'}]}).encode()
            (root / 'data/projects.json').write_bytes(payload)
            (root / 'data/unrelated-state.json').write_text('must not ship')
            env = {**os.environ, 'DRY_RUN': '1'}
            env.pop('FLY_API_TOKEN', None)
            result = subprocess.run([sys.executable, str(packager), str(root), 'fixture'],
                                    env=env, capture_output=True, text=True, timeout=30)
            self.assertEqual(result.returncode, 0, result.stderr)
            with tarfile.open(root / 'layer.tar.gz') as layer:
                self.assertEqual([n for n in layer.getnames() if n.startswith('app/data/')],
                                 ['app/data/projects.json'])
                self.assertEqual(layer.extractfile('app/data/projects.json').read(), payload)
                names = set(layer.getnames())
                self.assertIn('app/node_modules/ws/.wh..wh..opq', names)
                self.assertNotIn('app/node_modules/unrelated.json', names)
                self.assertNotIn('app/node_modules/ws/.npmrc', names)
                for name in ('package.json', 'package-lock.json'):
                    self.assertEqual(layer.extractfile('app/' + name).read(), (server / name).read_bytes())
                # Import from the archive alone. Missing transitive files must fail CI.
                app = root / 'isolated/app'
                for path in [*module.glob('*.js'), *module.glob('*.mjs'), *module.glob('lib/*.js'),
                             module / 'LICENSE', module / 'package.json']:
                    rel = path.relative_to(root)
                    copied = layer.extractfile('app/' + rel.as_posix()).read()
                    self.assertEqual(copied, path.read_bytes())
                    (app / rel).parent.mkdir(parents=True, exist_ok=True)
                    (app / rel).write_bytes(copied)
            subprocess.run(['node', '--input-type=module', '-e',
                            'import {WebSocketServer} from "ws"; new WebSocketServer({noServer:true}).close()'],
                           cwd=app, timeout=10, check=True)
            (module / 'package.json').write_text(json.dumps({'name': 'ws', 'version': '0.0.0'}))
            stale = subprocess.run(result.args, env=env, capture_output=True, text=True, timeout=30)
            self.assertNotEqual(stale.returncode, 0)
            self.assertIn('does not match package-lock.json', stale.stderr)


if __name__ == '__main__':
    unittest.main()
