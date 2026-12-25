#!/usr/bin/env python3
"""Create new WebP files from secured originals. Never overwrite an original."""
import argparse, hashlib, json, os, sys
from pathlib import Path
from PIL import Image, ImageOps
Image.MAX_IMAGE_PIXELS=40_000_000

def compress(source,destination):
    with Image.open(source) as original:
        if getattr(original,'n_frames',1)>1: raise ValueError('animated_image_not_supported')
        if original.format not in ('JPEG','PNG','WEBP'): raise ValueError('unsupported_image_format')
        image=ImageOps.exif_transpose(original)
        image=image.convert('RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB')
        image.thumbnail((1600,1600),Image.Resampling.LANCZOS)
        for attempt in range(7):
            from io import BytesIO
            buffer=BytesIO();image.save(buffer,format='WEBP',quality=max(55,82-attempt*5),method=6,exif=b'',icc_profile=b'',xmp=b'')
            data=buffer.getvalue()
            if len(data)<=350*1024:
                destination.write_bytes(data);os.chmod(destination,0o600)
                return {'width':image.width,'height':image.height,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
            image=image.resize((max(1,round(image.width*.85)),max(1,round(image.height*.85))),Image.Resampling.LANCZOS)
        raise ValueError('compression_target_not_met')

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('manifest',type=Path);parser.add_argument('output',type=Path);args=parser.parse_args()
    repo=next((parent for parent in Path(__file__).resolve().parents if (parent/'.git').exists()),Path(__file__).resolve().parent);out=args.output.resolve()
    if repo==out or repo in out.parents: parser.error('Ausgabe außerhalb des Git-Repositorys wählen.')
    out.mkdir(parents=True,exist_ok=True,mode=0o700);rows=json.loads(args.manifest.read_text(encoding='utf-8-sig'))['images'];results=[]
    for row in rows:
        result={k:row.get(k) for k in ('entry_key','position','source_hash')}
        try:
            if row['status']!='downloaded': raise ValueError('original_not_secured')
            source=Path(row['local_file'])
            if hashlib.sha256(source.read_bytes()).hexdigest()!=row['sha256']: raise ValueError('original_checksum_mismatch')
            dest=out/(row['source_hash']+'.webp');result.update(compress(source,dest),status='compressed',local_file=str(dest))
        except Exception as error: result.update(status='error',reason=str(error) if isinstance(error,ValueError) else type(error).__name__)
        results.append(result)
    from importlib.machinery import SourceFileLoader
    helper=SourceFileLoader('check_images',str(Path(__file__).with_name('check-images.py'))).load_module()
    helper.secure_json(out/'compressed-manifest.json',{'version':1,'images':results})
    failed=sum(r['status']!='compressed' for r in results);print(json.dumps({'images':len(results),'compressed':len(results)-failed,'failed':failed,'bytes':sum(r.get('bytes',0) for r in results)}));return 2 if failed else 0
if __name__=='__main__':sys.exit(main())
