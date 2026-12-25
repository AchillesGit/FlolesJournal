#!/usr/bin/env python3
"""Read-only Firebase inspection. Originals and token-bearing manifests stay private."""
import argparse, concurrent.futures, hashlib, json, os, sys, tempfile
from pathlib import Path
from urllib.parse import urlparse, unquote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

MAX_BYTES = 100 * 1024 * 1024

def secure_json(path, data):
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix='.manifest-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream: json.dump(data, stream, ensure_ascii=False, indent=2)
        os.chmod(temp, 0o600); os.replace(temp, path)
    finally:
        if os.path.exists(temp): os.unlink(temp)

def inventory(source):
    root=json.loads(source.read_text(encoding='utf-8-sig'));entries=root.get('entries',root);rows=[]
    for key,entry in sorted(entries.items()):
        for position,url in enumerate(entry.get('images') or []):
            u=urlparse(url)
            if u.scheme!='https' or u.hostname!='firebasestorage.googleapis.com':
                rows.append(dict(entry_key=key,position=position,url=url,status='invalid_url'));continue
            source_hash=hashlib.sha256(url.encode()).hexdigest()
            rows.append(dict(entry_key=key,position=position,url=url,source_hash=source_hash,source_object=unquote(u.path),status='not_checked'))
    return rows

def inspect(row, directory, download):
    row=dict(row)
    if row['status']=='invalid_url': return row
    destination=directory/'originals'/row['source_hash']
    # Resume only a previously verified local file; never treat an arbitrary file as good.
    if destination.exists() and row.get('sha256') and hashlib.sha256(destination.read_bytes()).hexdigest()==row['sha256']:
        row.update(status='downloaded',local_file=str(destination.resolve()));return row
    try:
        request=Request(row['url'],method='GET' if download else 'HEAD')
        try: response=urlopen(request,timeout=25)
        except HTTPError as error:
            if download or error.code not in (400,403,405): raise
            response=urlopen(Request(row['url'],headers={'Range':'bytes=0-0'}),timeout=25)
        with response:
            if urlparse(response.url).hostname not in ('firebasestorage.googleapis.com','storage.googleapis.com'):
                row.update(status='unexpected_redirect');return row
            row.update(http_status=response.status,content_type=response.headers.get('Content-Type'),content_length=response.headers.get('Content-Length'),generation=response.headers.get('x-goog-generation'),last_modified=response.headers.get('Last-Modified'))
            if not download:
                row.update(status='reachable');return row
            fd, temp = tempfile.mkstemp(dir=destination.parent,prefix='.download-')
            try:
                total=0;hasher=hashlib.sha256()
                with os.fdopen(fd,'wb') as stream:
                    while True:
                        chunk=response.read(1024*1024)
                        if not chunk: break
                        total+=len(chunk)
                        if total>MAX_BYTES: raise ValueError('image_too_large')
                        hasher.update(chunk);stream.write(chunk)
                content_length=response.headers.get('Content-Length')
                if content_length and total!=int(content_length): raise ValueError('truncated_download')
                if total==0: raise ValueError('empty_download')
                # Verify decodability without altering the source. Pillow is optional for checking.
                try:
                    from PIL import Image
                    with Image.open(temp) as image: image.verify()
                except ImportError: pass
                os.chmod(temp,0o600);os.replace(temp,destination)
                row.update(status='downloaded',bytes=total,sha256=hasher.hexdigest(),local_file=str(destination.resolve()))
            finally:
                if os.path.exists(temp): os.unlink(temp)
    except HTTPError as error:
        row.update(status={401:'unauthorized',403:'forbidden',404:'not_found',410:'gone',429:'rate_limited'}.get(error.code,'http_error'),http_status=error.code)
    except URLError: row.update(status='network_error')
    except Exception as error: row.update(status='download_error',error_type=type(error).__name__)
    return row

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('export',type=Path);parser.add_argument('output',type=Path);parser.add_argument('--download',action='store_true',help='Erreichbare Originale unverändert sichern');parser.add_argument('--limit',type=int);parser.add_argument('--workers',type=int,default=3);args=parser.parse_args()
    repo=next((parent for parent in Path(__file__).resolve().parents if (parent/'.git').exists()),Path(__file__).resolve().parent);out=args.output.resolve()
    if out==repo or repo in out.parents: parser.error('Ausgabe muss außerhalb des Git-Repositorys liegen.')
    out.mkdir(parents=True,exist_ok=True,mode=0o700);os.chmod(out,0o700);(out/'originals').mkdir(exist_ok=True,mode=0o700)
    manifest=out/'image-manifest.json';rows=inventory(args.export)
    if manifest.exists():
        previous={r.get('source_hash'):r for r in json.loads(manifest.read_text(encoding='utf-8-sig')).get('images',[])}
        rows=[{**r,**previous.get(r.get('source_hash'),{}),'entry_key':r['entry_key'],'position':r['position']} for r in rows]
    selected=rows[:args.limit] if args.limit else rows
    # Small bounded batches, checkpoint after each batch, stop on a systemic block.
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(4,args.workers))) as pool:
        for start in range(0,len(selected),max(1,min(4,args.workers))):
            batch=list(pool.map(lambda row:inspect(row,out,args.download),selected[start:start+max(1,min(4,args.workers))]))
            rows[start:start+len(batch)]=batch
            report={'version':1,'export_sha256':hashlib.sha256(args.export.read_bytes()).hexdigest(),'images':rows}
            secure_json(manifest,report)
            print(f'Geprüft: {min(start+len(batch),len(selected))}/{len(selected)}',flush=True)
            if all(r['status']=='network_error' for r in batch):
                print('Netzwerkzugriff fehlgeschlagen. Rest bleibt ausdrücklich ungeprüft.');break
            if any(r['status']=='rate_limited' for r in batch):
                print('Anbieter begrenzt Anfragen. Später erneut starten.');break
    counts={status:sum(r['status']==status for r in rows) for status in sorted({r['status'] for r in rows})}
    secure_json(out/'image-report.json',{'total_references':len(rows),'statuses':counts,'complete':all(r['status']=='downloaded' for r in rows)})
    print(json.dumps(counts));return 0 if all(r['status'] in ('downloaded','reachable') for r in rows) else 2
if __name__=='__main__': sys.exit(main())
