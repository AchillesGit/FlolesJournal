"""Package compressed image copies as bounded, portable ZIP batches."""
import hashlib
import json
import os
import re
import zipfile
from pathlib import Path

MAX_BATCH_BYTES = 20 * 1024 * 1024


def pack_batches(rows, output, max_bytes=MAX_BATCH_BYTES):
    groups = {}
    for row in rows:
        if row.get('status') != 'compressed':
            raise ValueError('cannot_package_incomplete_compression')
        source_hash = row.get('source_hash', '')
        if not re.fullmatch(r'[a-f0-9]{64}', source_hash):
            raise ValueError('invalid_source_hash')
        source = Path(row['local_file'])
        content = source.read_bytes()
        if len(content) != row['bytes'] or hashlib.sha256(content).hexdigest() != row['sha256']:
            raise ValueError('compressed_checksum_mismatch')
        name = f'images/{source_hash}.webp'
        portable = {key: row[key] for key in ('entry_key', 'position', 'source_hash', 'status', 'width', 'height', 'bytes', 'sha256')}
        portable['local_file'] = name
        if source_hash not in groups:
            groups[source_hash] = {'name': name, 'path': source, 'bytes': len(content), 'sha256': row['sha256'], 'rows': []}
        elif groups[source_hash]['sha256'] != row['sha256']:
            raise ValueError('conflicting_compressed_files')
        groups[source_hash]['rows'].append(portable)

    output = Path(output)
    output.mkdir(parents=True, exist_ok=True, mode=0o700)

    def manifest(batch):
        return json.dumps({'version': 1, 'images': [row for group in batch for row in group['rows']]}, ensure_ascii=False, indent=2).encode('utf-8')

    def estimated_size(batch):
        # ZIP_STORED, ASCII paths, no extra fields/comments: local + central
        # headers are 30 + 46 bytes, plus each filename twice; EOCD is 22.
        files = [(group['name'], group['bytes']) for group in batch]
        files.append(('images.json', len(manifest(batch))))
        return 22 + sum(size + 76 + 2 * len(name.encode('utf-8')) for name, size in files)

    batches, current = [], []
    for group in groups.values():
        if estimated_size(current + [group]) > max_bytes:
            if not current:
                raise ValueError('image_group_exceeds_batch_limit')
            batches.append(current)
            current = []
        if estimated_size([group]) > max_bytes:
            raise ValueError('image_group_exceeds_batch_limit')
        current.append(group)
    if current:
        batches.append(current)

    result = []
    for number, batch in enumerate(batches, 1):
        dest = output / f'Floles-Bilder-{number:03d}.zip'
        temp = dest.with_suffix('.zip.partial')
        try:
            with zipfile.ZipFile(temp, 'w', compression=zipfile.ZIP_STORED) as archive:
                for group in batch:
                    content = group['path'].read_bytes()
                    if hashlib.sha256(content).hexdigest() != group['sha256']:
                        raise ValueError('compressed_file_changed_during_packaging')
                    archive.writestr(group['name'], content)
                archive.writestr('images.json', manifest(batch))
            if temp.stat().st_size > max_bytes:
                raise ValueError('batch_exceeds_upload_limit')
            os.chmod(temp, 0o600)
            os.replace(temp, dest)
        finally:
            if temp.exists():
                temp.unlink()
        result.append({'file': dest.name, 'bytes': dest.stat().st_size, 'image_references': sum(len(group['rows']) for group in batch), 'sha256': hashlib.sha256(dest.read_bytes()).hexdigest()})
    return result
