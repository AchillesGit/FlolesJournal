import base64
import contextlib
import hashlib
import importlib.util
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch
from PIL import Image
from image_batches import pack_batches


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), Path(__file__).with_name(name+'.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


verify = load('verify-image-batches')
compressor = load('compress-images')
local = load('run-local-import')


class BatchVerificationTests(unittest.TestCase):
    def fixture(self, root):
        source = root/'source.png'
        target = root/'copy.webp'
        Image.new('RGB', (60, 40), 'green').save(source)
        key = hashlib.sha256(b'fixture').hexdigest()
        row = dict(compressor.compress(source, target), entry_key='fixture', position=0, source_hash=key, status='compressed', local_file=str(target))
        batches = pack_batches([row], root/'batches')
        report = dict(complete=True, failed=0, images=1, compressed=1, bytes=row['bytes'], packages=batches)
        originals = {'images': [dict(entry_key='fixture', position=0, source_hash=key)]}
        return report, originals, [root/'batches'/batches[0]['file']]

    def test_decodes_and_stages_every_reference(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            report, originals, archives = self.fixture(root)
            with contextlib.redirect_stdout(io.StringIO()):
                result = verify.verify_batches(report, originals, archives, root/'verified')
            self.assertEqual(result['decoded_images'], 1)
            manifest = json.loads((root/'verified/compressed-manifest.json').read_text(encoding='utf-8'))
            self.assertTrue(Path(manifest['images'][0]['local_file']).is_file())

    def test_rejects_archive_path_traversal_even_with_matching_archive_checksum(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            report, originals, archives = self.fixture(root)
            with zipfile.ZipFile(archives[0], 'a') as archive:
                archive.writestr('../escape.webp', b'not-an-image')
            report['packages'][0].update(bytes=archives[0].stat().st_size, sha256=hashlib.sha256(archives[0].read_bytes()).hexdigest())
            with self.assertRaisesRegex(ValueError, 'unexpected_zip_entry'):
                verify.verify_batches(report, originals, archives, root/'verified')
            self.assertFalse((root/'escape.webp').exists())

    def test_rejects_missing_package(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            report, originals, archives = self.fixture(root)
            with self.assertRaisesRegex(ValueError, 'package_set'):
                verify.verify_batches(report, originals, [], root/'verified')


class LocalImportTests(unittest.TestCase):
    def test_rejects_public_keys_and_wrong_project_role_claims(self):
        self.assertFalse(local.privileged_key('sb_publishable_test'))
        for claims in [{'role': 'anon', 'ref': 'htziqaxhhlcihknmjxzo'}, {'role': 'service_role', 'ref': 'wrong-project'}]:
            encoded = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip('=')
            self.assertFalse(local.privileged_key('test.'+encoded+'.test-only'))
        self.assertTrue(local.privileged_key('sb_secret_test-only'))

    def test_declined_snapshot_confirmation_never_requests_key_or_applies(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)/'floles-private'
            (base/'komprimiert').mkdir(parents=True)
            calls = []
            def fake_run(command, **kwargs):
                calls.append(command)
                (base/'import-dry-run.json').write_text(json.dumps({'entries': 135, 'recipes': 41, 'images': 572}), encoding='utf-8')
            with patch.dict(local.os.environ, {'USERPROFILE': d}), patch.object(local, 'node_runtime', return_value='node'), patch.object(local.subprocess, 'run', side_effect=fake_run), patch('builtins.input', return_value='NEIN'), patch.object(local.getpass, 'getpass') as secret, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(local.main(), 2)
                secret.assert_not_called()
            self.assertEqual(len(calls), 1)
            self.assertNotIn('--apply', calls[0])

    def test_secret_only_reaches_apply_process_environment(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)/'floles-private'
            (base/'komprimiert').mkdir(parents=True)
            captured = []
            def fake_run(command, **kwargs):
                captured.append((command, dict(kwargs['env'])))
                (base/'import-dry-run.json').write_text(json.dumps({'entries': 135, 'recipes': 41, 'images': 572}), encoding='utf-8')
            output = io.StringIO()
            with patch.dict(local.os.environ, {'USERPROFILE': d}), patch.object(local, 'node_runtime', return_value='node'), patch.object(local.subprocess, 'run', side_effect=fake_run), patch('builtins.input', side_effect=['JA', 'IMPORT']), patch.object(local.getpass, 'getpass', return_value='sb_secret_test-only'), contextlib.redirect_stdout(output):
                self.assertEqual(local.main(), 0)
            self.assertEqual(len(captured), 2)
            self.assertNotIn('SUPABASE_SERVICE_ROLE_KEY', captured[0][1])
            self.assertEqual(captured[1][1]['SUPABASE_SERVICE_ROLE_KEY'], 'sb_secret_test-only')
            self.assertIn('--apply', captured[1][0])
            self.assertNotIn('sb_secret_test-only', output.getvalue())
            self.assertNotIn('sb_secret_test-only', ''.join(p.read_text() for p in base.glob('*.json')))

    def test_portable_runtime_verifies_archive_and_reuses_cached_binary(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            archive = io.BytesIO()
            with zipfile.ZipFile(archive, 'w') as bundle:
                bundle.writestr('node-'+local.NODE_VERSION+'-win-x64/node.exe', b'test-only-runtime')
            data = archive.getvalue()
            checksums = (hashlib.sha256(data).hexdigest()+'  node-'+local.NODE_VERSION+'-win-x64.zip\n').encode()
            with patch.object(local.shutil, 'which', return_value=None), patch.object(local.platform, 'machine', return_value='AMD64'), patch.object(local.urllib.request, 'urlopen', side_effect=[io.BytesIO(checksums), io.BytesIO(data)]) as network, contextlib.redirect_stdout(io.StringIO()):
                path = local.node_runtime(root, windows=True)
                self.assertEqual(Path(path).read_bytes(), b'test-only-runtime')
                self.assertEqual(local.node_runtime(root, windows=True), path)
                self.assertEqual(network.call_count, 2)


class TargetFingerprintTests(unittest.TestCase):
    def test_postgres_compatible_fingerprint_and_no_private_text_in_query(self):
        builder = load('build-verification-sql')
        values = ['Äpfel 🍎', 'Zeile 1\nZeile 2', None, 7, ['Salz', '1–2 TL']]
        self.assertEqual(builder.fingerprint(values), 'bf2ffc3b673ef53b464c4e60ecab9e20cdef91487762c32b10a7d0f3db0d8f4b')
        self.assertEqual(builder.timestamp('2026-01-01T13:00:00+01:00'), '2026-01-01T12:00:00.000000Z')
        entry = dict(id='10000000-0000-4000-8000-000000000001',legacy_id='private-source',title='Private title',entry_date='2026-01-01',body='PRIVATE_DIARY_BODY_NOT_IN_SQL',modified_by=None,updated_at='2026-01-01T12:00:00Z')
        sql = builder.build({'entries':[entry],'recipes':[],'photos':[]},{'images':[]})
        self.assertNotIn(entry['body'],sql)
        self.assertNotIn(entry['title'],sql)


if __name__ == '__main__':
    unittest.main()
