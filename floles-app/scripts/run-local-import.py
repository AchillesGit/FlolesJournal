#!/usr/bin/env python3
"""Run the reviewed import locally; never persist the private Supabase key."""
import base64
import getpass
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

TARGET = 'https://htziqaxhhlcihknmjxzo.supabase.co'
NODE_VERSION = 'v24.24.0'


def privileged_key(key):
    if key.startswith('sb_secret_'):
        return True
    try:
        encoded = key.split('.')[1]
        payload = json.loads(base64.urlsafe_b64decode(encoded + '=' * (-len(encoded) % 4)))
        return payload.get('role') == 'service_role' and payload.get('ref') == 'htziqaxhhlcihknmjxzo'
    except (ValueError, KeyError, IndexError, UnicodeDecodeError):
        return False


def node_runtime(base, windows=None):
    existing = shutil.which('node')
    if existing:
        try:
            version = subprocess.check_output([existing, '--version'], text=True).strip()
            if int(version.lstrip('v').split('.')[0]) >= 22:
                return existing
        except (OSError, ValueError, subprocess.SubprocessError):
            pass
    if windows is None:
        windows = os.name == 'nt'
    if not windows:
        raise ValueError('Bitte Node.js 24 LTS installieren und erneut starten.')
    runtime = base/'import-runtime'
    runtime.mkdir(parents=True, exist_ok=True)
    exe = runtime/'node.exe'
    record = runtime/'runtime-info.json'
    if exe.exists() and record.exists():
        metadata = json.loads(record.read_text(encoding='utf-8'))
        if metadata.get('version') == NODE_VERSION and hashlib.sha256(exe.read_bytes()).hexdigest() == metadata.get('sha256'):
            return str(exe)
    architecture = 'arm64' if platform.machine().lower() in ('arm64', 'aarch64') else 'x64'
    filename = f'node-{NODE_VERSION}-win-{architecture}.zip'
    url = f'https://nodejs.org/dist/{NODE_VERSION}/'
    print('Lade die offizielle portable Node-Laufzeit. Keine systemweite Installation.', flush=True)
    with urllib.request.urlopen(url+'SHASUMS256.txt', timeout=60) as response:
        checksums = {line.split()[1].lstrip('*'): line.split()[0] for line in response.read().decode('ascii').splitlines() if len(line.split()) == 2}
    expected = checksums.get(filename)
    if not expected or not re.fullmatch('[a-f0-9]{64}', expected):
        raise ValueError('Offizielle Laufzeit-Pruefsumme fehlt.')
    fd, temporary = tempfile.mkstemp(dir=runtime, suffix='.zip')
    try:
        hasher = hashlib.sha256()
        size = 0
        with os.fdopen(fd, 'wb') as stream, urllib.request.urlopen(url+filename, timeout=120) as response:
            while True:
                chunk = response.read(1024*1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > 100*1024*1024:
                    raise ValueError('Unerwartete Laufzeit-Archivgroesse.')
                hasher.update(chunk)
                stream.write(chunk)
        if hasher.hexdigest() != expected:
            raise ValueError('Die Node-Laufzeit stimmt nicht mit der offiziellen Pruefsumme ueberein.')
        with zipfile.ZipFile(temporary) as archive:
            member = f'node-{NODE_VERSION}-win-{architecture}/node.exe'
            if archive.getinfo(member).file_size > 200*1024*1024:
                raise ValueError('Unerwartete Laufzeitgroesse.')
            content = archive.read(member)
        exe.write_bytes(content)
        record.write_text(json.dumps({'version': NODE_VERSION, 'sha256': hashlib.sha256(content).hexdigest()}), encoding='utf-8')
    finally:
        Path(temporary).unlink(missing_ok=True)
    return str(exe)


def main():
    root = Path(__file__).resolve().parents[1]
    base = Path(os.environ.get('USERPROFILE', str(Path.home())))/'floles-private'
    images = base/'komprimiert'
    if not images.is_dir():
        raise ValueError('Der Ordner floles-private/komprimiert mit den WebP-Kopien fehlt.')
    env = os.environ.copy()
    env.pop('SUPABASE_SERVICE_ROLE_KEY', None)
    env['FLOLES_IMAGE_DIR'] = str(images)
    node = node_runtime(base)
    command = [node, str(root/'scripts/migrate.mjs'), str(root/'prepared.json'), str(root/'compressed-manifest.json')]
    dry_run = base/'import-dry-run.json'
    subprocess.run(command+[str(dry_run), '--confirm-author-mapping'], env=env, check=True)
    report = json.loads(dry_run.read_text(encoding='utf-8'))
    print(f"\nVorbereitet: {report['entries']} Eintraege, {report['recipes']} Rezepte, {report['images']} Bilder.")
    print('Ziel: Supabase Training. Die alten Systeme und Originaldateien bleiben erhalten.')
    print('Dieses Programm schreibt ausschliesslich Floles-Daten in das feste Zielprojekt.')
    if input('Seit den gesicherten Exporten wurden KEINE alten Eintraege/Rezepte geaendert? Tippe JA: ').strip().upper() != 'JA':
        print('Abgebrochen. Zuerst frische Exporte sichern und den Import neu vorbereiten.')
        return 2
    print('Bitte waehrend des Imports in beiden alten Apps nichts anlegen, bearbeiten oder loeschen.')
    if input('Schreibpause fuer den Umzug bestaetigen: Tippe IMPORT: ').strip() != 'IMPORT':
        print('Abgebrochen. Es wurden noch keine Daten in Supabase geschrieben.')
        return 2
    print('\nDen privaten Supabase-Schluessel nur hier eingeben, nicht im Chat.')
    print('Zulaessig: Secret Key (sb_secret_...) oder service_role Key des Projekts Training.')
    print('Kein Publishable-/Anon-Key und kein Datenbankpasswort.')
    key = getpass.getpass('Privater Supabase-Schluessel (Eingabe bleibt unsichtbar): ').strip()
    if not privileged_key(key):
        raise ValueError('Schluesseltyp oder Zielprojekt passt nicht. Es wurde nichts importiert.')
    env['SUPABASE_URL'] = TARGET
    env['SUPABASE_SERVICE_ROLE_KEY'] = key
    destination = base/'import-report.json'
    try:
        subprocess.run(command+[str(destination), '--apply', '--confirm-cutover', '--confirm-author-mapping'], env=env, check=True)
    finally:
        env.pop('SUPABASE_SERVICE_ROLE_KEY', None)
        key = ''
    print('\nImportlauf abgeschlossen. Bitte import-report.json hier im Chat anhaengen:')
    print(destination)
    print('Bitte die Schreibpause bis zum unabhaengigen Abschlussabgleich beibehalten.')
    print('Die alten Apps und Originale bleiben erhalten.')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except ValueError as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
    except (OSError, subprocess.SubprocessError):
        print('Import nicht abgeschlossen. Bitte die sichtbare Fehlermeldung und ggf. import-report.json zeigen. Den Schluessel nicht mitsenden.', file=sys.stderr)
        raise SystemExit(1)
