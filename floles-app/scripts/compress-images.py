#!/usr/bin/env python3
"""Create resumable WebP display copies without changing original files."""
import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from collections import Counter
from pathlib import Path
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 40_000_000


def secure_json(path, data):
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix='.manifest-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(data, stream, ensure_ascii=False, indent=2)
        os.chmod(temporary, 0o600)
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def source_details(image):
    return {'source_format': image.format, 'source_frames': getattr(image, 'n_frames', 1)}


def compress(source, destination):
    with Image.open(source) as original:
        details = source_details(original)
        if original.format == 'MPO':
            # MPO is a multi-picture JPEG container, not a timed animation.
            # Preserve the complete original; use its first still for display.
            original.seek(0)
            details['frame_selection'] = 'first_still_from_mpo'
        else:
            if details['source_frames'] > 1:
                raise ValueError('animated_image_not_supported')
            if original.format not in ('JPEG', 'PNG', 'WEBP'):
                raise ValueError('unsupported_image_format')
        image = ImageOps.exif_transpose(original)
        image = image.convert('RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB')
        image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        from io import BytesIO
        for attempt in range(7):
            buffer = BytesIO()
            image.save(buffer, format='WEBP', quality=max(55, 82-attempt*5), method=6, exif=b'', icc_profile=b'', xmp=b'')
            data = buffer.getvalue()
            if len(data) <= 350*1024:
                destination.write_bytes(data)
                os.chmod(destination, 0o600)
                return {**details, 'width': image.width, 'height': image.height, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
            image = image.resize((max(1, round(image.width*.85)), max(1, round(image.height*.85))), Image.Resampling.LANCZOS)
        raise ValueError('compression_target_not_met')


def reference(row):
    return (row.get('entry_key'), row.get('position'), row.get('source_hash'))


def reusable(previous, source_row, destination):
    if not previous or previous.get('status') != 'compressed':
        return None
    if reference(previous) != reference(source_row):
        return None
    if previous.get('source_sha256') not in (None, source_row['sha256']):
        return None
    try:
        data = destination.read_bytes()
        if len(data) != previous['bytes'] or len(data) > 350*1024 or hashlib.sha256(data).hexdigest() != previous['sha256']:
            return None
        with Image.open(destination) as image:
            if image.format != 'WEBP' or getattr(image, 'n_frames', 1) != 1 or image.size != (previous['width'], previous['height']) or max(image.size) > 1600 or len(image.getexif()):
                return None
    except (OSError, KeyError, ValueError):
        return None
    return {**previous, 'local_file': str(destination), 'source_sha256': source_row['sha256']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--pack', action='store_true', help='ZIP-Pakete bis 20 MiB erstellen')
    args = parser.parse_args()
    repo = next((p for p in Path(__file__).resolve().parents if (p/'.git').exists()), Path(__file__).resolve().parent)
    out = args.output.resolve()
    if repo == out or repo in out.parents:
        parser.error('Ausgabe außerhalb des Git-Repositorys wählen.')
    out.mkdir(parents=True, exist_ok=True, mode=0o700)
    raw_manifest = args.manifest.read_bytes()
    rows = json.loads(raw_manifest.decode('utf-8-sig'))['images']
    checkpoint = out/'compressed-manifest.json'
    previous = {}
    if checkpoint.exists():
        previous = {reference(row): row for row in json.loads(checkpoint.read_text(encoding='utf-8-sig'))['images']}
    outcomes = dict(previous)
    results = []
    reused = 0
    for row in rows:
        result = {key: row.get(key) for key in ('entry_key', 'position', 'source_hash')}
        try:
            if row['status'] != 'downloaded':
                raise ValueError('original_not_secured')
            if not re.fullmatch(r'[a-f0-9]{64}', row.get('source_hash', '')):
                raise ValueError('invalid_source_hash')
            source = Path(row['local_file'])
            if hashlib.sha256(source.read_bytes()).hexdigest() != row['sha256']:
                raise ValueError('original_checksum_mismatch')
            destination = out/(row['source_hash']+'.webp')
            with Image.open(source) as original:
                result.update(source_details(original))
            existing = reusable(previous.get(reference(row)), row, destination)
            if existing:
                result = existing
                if 'source_format' not in result:
                    with Image.open(source) as original:
                        result.update(source_details(original))
                reused += 1
            else:
                result.update(compress(source, destination), source_sha256=row['sha256'], status='compressed', local_file=str(destination))
        except Exception as error:
            result.update(status='error', reason=str(error) if isinstance(error, ValueError) else type(error).__name__)
        results.append(result)
        outcomes[reference(row)] = result
        if len(results) % 10 == 0 or len(results) == len(rows):
            print(f'Fertig/geprueft: {len(results)}/{len(rows)}; wiederverwendet: {reused}', flush=True)
            # Retain later successes from an older checkpoint even if interrupted.
            secure_json(checkpoint, {'version': 2, 'source_manifest_sha256': hashlib.sha256(raw_manifest).hexdigest(), 'images': [outcomes[reference(r)] for r in rows if reference(r) in outcomes]})
    failed = sum(row['status'] != 'compressed' for row in results)
    summary = {
        'images': len(results), 'compressed': len(results)-failed, 'reused': reused,
        'newly_compressed': len(results)-failed-reused, 'failed': failed,
        'bytes': sum(row.get('bytes', 0) for row in results if row['status'] == 'compressed'),
        'source_formats': dict(Counter(row.get('source_format', 'unknown') for row in results if row['status'] == 'compressed')),
        'mpo_display_copies': sum(row.get('frame_selection') == 'first_still_from_mpo' for row in results),
        'packages': [],
    }
    if args.pack and not failed:
        try:
            from image_batches import pack_batches
            summary['packages'] = pack_batches(results, out/'pakete')
        except Exception as error:
            summary['packaging_error'] = str(error) if isinstance(error, ValueError) else type(error).__name__
            failed += 1
    summary['complete'] = failed == 0
    secure_json(out/'compression-report.json', summary)
    print(json.dumps(summary))
    return 2 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
