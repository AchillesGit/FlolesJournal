#!/usr/bin/env python3
"""Validate uploaded image batches and stage portable files outside Git."""
import argparse
import hashlib
import io
import json
import os
import re
import stat
import tempfile
import zipfile
from pathlib import Path
from PIL import Image


def secure_json(path, value):
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix='.audit-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
        os.chmod(temporary, 0o600)
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def reference(row):
    return (row.get('entry_key'), row.get('position'), row.get('source_hash'))


def verify_batches(report, originals, archives, output):
    if report.get('complete') is not True or report.get('failed') != 0:
        raise ValueError('compression_incomplete')
    expected = {reference(row): row for row in originals['images']}
    if len(expected) != len(originals['images']):
        raise ValueError('duplicate_original_references')
    if report.get('images') != len(expected) or report.get('compressed') != len(expected):
        raise ValueError('compression_count_mismatch')
    expected_packages = {p['file']: p for p in report['packages']}
    actual = {Path(p).name: Path(p) for p in archives}
    if len(actual) != len(archives) or len(expected_packages) != len(report['packages']) or set(actual) != set(expected_packages):
        raise ValueError('package_set_mismatch')
    output = Path(output).resolve()
    repo = next((p for p in Path(__file__).resolve().parents if (p/'.git').exists()), Path(__file__).resolve().parent)
    if output == repo or repo in output.parents:
        raise ValueError('private_output_must_be_outside_repository')
    output.mkdir(parents=True, exist_ok=True, mode=0o700)
    images_dir = output/'images'
    images_dir.mkdir(exist_ok=True, mode=0o700)
    seen, extracted, combined = set(), {}, []
    dimensions = []
    for name in sorted(actual):
        package = actual[name]
        declared = expected_packages[name]
        data = package.read_bytes()
        if len(data) != declared['bytes'] or len(data) > 20*1024*1024 or hashlib.sha256(data).hexdigest() != declared['sha256']:
            raise ValueError('package_checksum_or_size_mismatch')
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            names = [info.filename for info in infos]
            if len(names) != len(set(names)) or 'images.json' not in names:
                raise ValueError('duplicate_or_missing_zip_entries')
            for info in infos:
                if info.flag_bits & 1 or stat.S_ISLNK(info.external_attr >> 16):
                    raise ValueError('unsupported_zip_entry')
                if info.filename == 'images.json':
                    if info.file_size > 2*1024*1024:
                        raise ValueError('oversized_package_manifest')
                elif not re.fullmatch(r'images/[a-f0-9]{64}\.webp', info.filename) or not 1 <= info.file_size <= 358400:
                    raise ValueError('unexpected_zip_entry')
            rows = json.loads(archive.read('images.json').decode('utf-8-sig'))['images']
            if len(rows) != declared['image_references']:
                raise ValueError('package_reference_count_mismatch')
            referenced_names = set()
            for row in rows:
                ref = reference(row)
                if ref in seen or ref not in expected or row.get('status') != 'compressed':
                    raise ValueError('duplicate_or_unknown_image_reference')
                source_hash = row.get('source_hash', '')
                if not re.fullmatch('[a-f0-9]{64}', source_hash):
                    raise ValueError('invalid_source_hash')
                member = 'images/'+source_hash+'.webp'
                if row.get('local_file') != member:
                    raise ValueError('nonportable_image_path')
                referenced_names.add(member)
                blob = archive.read(member)
                if len(blob) != row['bytes'] or hashlib.sha256(blob).hexdigest() != row['sha256']:
                    raise ValueError('image_checksum_mismatch')
                if extracted.get(source_hash) not in (None, row['sha256']):
                    raise ValueError('conflicting_image_content')
                if source_hash not in extracted:
                    with Image.open(io.BytesIO(blob)) as image:
                        if image.format != 'WEBP' or image.size != (row['width'], row['height']) or max(image.size) > 1600 or min(image.size) < 1 or getattr(image, 'n_frames', 1) != 1:
                            raise ValueError('image_format_or_dimensions_mismatch')
                        image.load()
                        if len(image.getexif()) or image.info.get('icc_profile') or image.info.get('xmp'):
                            raise ValueError('unexpected_image_metadata')
                        dimensions.append(image.size)
                    destination = images_dir/(source_hash+'.webp')
                    if destination.exists() and hashlib.sha256(destination.read_bytes()).hexdigest() != row['sha256']:
                        raise ValueError('conflicting_staged_image')
                    destination.write_bytes(blob)
                    os.chmod(destination, 0o600)
                    extracted[source_hash] = row['sha256']
                else:
                    destination = images_dir/(source_hash+'.webp')
                combined.append({**row, 'local_file': str(destination)})
                seen.add(ref)
            if set(names) != referenced_names | {'images.json'}:
                raise ValueError('unreferenced_zip_entries')
        print(f'Paket geprueft: {name}; Referenzen: {len(combined)}/{len(expected)}', flush=True)
    if seen != set(expected) or sum(row['bytes'] for row in combined) != report['bytes']:
        raise ValueError('final_image_count_or_bytes_mismatch')
    audit = {'status': 'verified', 'packages': len(actual), 'image_references': len(combined), 'unique_files': len(extracted), 'bytes': report['bytes'], 'decoded_images': len(dimensions), 'metadata_removed': True, 'max_edge': max((max(size) for size in dimensions), default=0), 'issues': []}
    secure_json(output/'compressed-manifest.json', {'version': 2, 'images': combined})
    secure_json(output/'batch-audit.json', audit)
    return audit


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('original_manifest', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('archives', type=Path, nargs='+')
    args = parser.parse_args()
    try:
        audit = verify_batches(json.loads(args.report.read_text(encoding='utf-8-sig')), json.loads(args.original_manifest.read_text(encoding='utf-8-sig')), args.archives, args.output)
        print(json.dumps(audit))
    except (ValueError, KeyError, OSError, zipfile.BadZipFile) as error:
        print('Paketpruefung fehlgeschlagen: '+str(error), file=__import__('sys').stderr)
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
