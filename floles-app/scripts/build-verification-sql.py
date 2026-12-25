#!/usr/bin/env python3
"""Build read-only target comparisons using fingerprints, not private text."""
import argparse
import hashlib
import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path


def timestamp(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00')).astimezone(timezone.utc).isoformat(timespec='microseconds').replace('+00:00', 'Z')


def fingerprint(values):
    return hashlib.sha256(json.dumps(values, ensure_ascii=False, separators=(', ', ': ')).encode('utf-8')).hexdigest()


def build(prepared, compressed):
    refs = {(r['entry_key'], r['position'], r['source_hash']): r for r in compressed['images']}
    groups = {'entries': [], 'recipes': [], 'images': [], 'storage': []}
    for r in prepared['entries']:
        groups['entries'].append((r['id'], fingerprint([r['id'], r['legacy_id'], r['title'], r['entry_date'], r['body'], r['modified_by'], timestamp(r['updated_at'])])))
    for r in prepared['recipes']:
        values = [r['id'], r['legacy_id'], r['title'], [[i['name'], i['amountWithUnit']] for i in r['ingredients']], r['steps'], r['portions'], r['kcal'], r['icon'], r['tags'], timestamp(r['created_at'])]
        groups['recipes'].append((r['id'], fingerprint(values)))
    for p in prepared['photos']:
        c = refs[(p['entry_key'], p['position'], p['source_hash'])]
        values = [p['id'], p['legacy_id'], p['entry_id'], p['object_path'], p['position'], c['width'], c['height'], c['bytes']]
        groups['images'].append((p['id'], fingerprint(values)))
        blob = Path(c['local_file']).read_bytes()
        if hashlib.sha256(blob).hexdigest() != c['sha256']:
            raise ValueError('staged_image_changed')
        groups['storage'].append((p['object_path'], fingerprint([p['object_path'], len(blob), hashlib.md5(blob).hexdigest(), 'image/webp'])))
    actual = {
        'entries': "select id::text as id, encode(sha256(convert_to(jsonb_build_array(id::text,legacy_id,title,entry_date::text,body,modified_by::text,to_char(updated_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"'))::text,'UTF8')),'hex') as h from public.floles_entries where legacy_id is not null",
        'recipes': "select r.id::text as id, encode(sha256(convert_to(jsonb_build_array(r.id::text,r.legacy_id,r.title,(select coalesce(jsonb_agg(jsonb_build_array(v->>'name',v->>'amountWithUnit') order by ord),'[]'::jsonb) from jsonb_array_elements(r.ingredients) with ordinality as i(v,ord)),to_jsonb(r.steps),r.portions,r.kcal,r.icon,to_jsonb(r.tags),to_char(r.created_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"'))::text,'UTF8')),'hex') as h from public.floles_recipes r where legacy_id is not null",
        'images': "select id::text as id, encode(sha256(convert_to(jsonb_build_array(id::text,legacy_id,entry_id::text,object_path,position,width,height,bytes)::text,'UTF8')),'hex') as h from public.floles_entry_images where legacy_id is not null",
        'storage': "select name as id, encode(sha256(convert_to(jsonb_build_array(name,(metadata->>'size')::bigint,trim(both '\"' from metadata->>'eTag'),metadata->>'mimetype')::text,'UTF8')),'hex') as h from storage.objects where bucket_id='floles-images'",
    }
    ctes, selects = [], []
    for name, rows in groups.items():
        for identifier, digest in rows:
            if name == 'storage':
                if not re.fullmatch(r'[a-f0-9-]{36}/[a-f0-9-]{36}\.webp', identifier):
                    raise ValueError('invalid_object_path')
            else:
                uuid.UUID(identifier)
            if not re.fullmatch('[a-f0-9]{64}', digest):
                raise ValueError('invalid_fingerprint')
        if not rows:
            values = 'select null::text as id,null::text as h where false'
        else:
            values = 'values '+','.join("('"+identifier+"','"+digest+"')" for identifier, digest in rows)
        ctes.extend([f'{name}_expected(id,h) as ({values})', f'{name}_actual as ({actual[name]})'])
        selects.append(f"select '{name}' as section,count(*) filter(where e.id is not null) as expected,count(*) filter(where a.id is not null) as actual,count(*) filter(where e.id is not null and a.id is null) as missing,count(*) filter(where e.id is null and a.id is not null) as unexpected,count(*) filter(where e.id is not null and a.id is not null and e.h<>a.h) as mismatched,count(*) filter(where e.id is not null and a.id is not null and e.h=a.h) as matching from {name}_expected e full join {name}_actual a using(id)")
    return 'with '+',\n'.join(ctes)+'\n'+'\nunion all\n'.join(selects)+';\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('prepared', type=Path)
    parser.add_argument('compressed', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    sql = build(json.loads(args.prepared.read_text(encoding='utf-8-sig')), json.loads(args.compressed.read_text(encoding='utf-8-sig')))
    args.output.write_text(sql, encoding='utf-8')
    args.output.chmod(0o600)
    print('Read-only comparison query generated; private text is represented by fingerprints only.')


if __name__ == '__main__':
    main()
