import importlib.util, tempfile, unittest, json, zipfile, hashlib
from image_batches import pack_batches
from pathlib import Path
from PIL import Image
spec=importlib.util.spec_from_file_location('compress_images',Path(__file__).with_name('compress-images.py'));module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class CompressionTests(unittest.TestCase):
 def test_orientation_size_and_metadata(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);im=Image.new('RGB',(2400,1800),'#e7b6ac');exif=Image.Exif();exif[274]=6;exif[271]='Camera identity';im.save(root/'original.jpg',exif=exif)
   result=module.compress(root/'original.jpg',root/'out.webp');self.assertEqual((result['width'],result['height']),(1200,1600));self.assertLessEqual(result['bytes'],358400)
   with Image.open(root/'out.webp') as output:self.assertEqual(len(output.getexif()),0);self.assertEqual(output.format,'WEBP')
   with Image.open(root/'original.jpg') as original:self.assertEqual(original.getexif()[271],'Camera identity')
 def test_transparency_and_no_upscaling(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);Image.new('RGBA',(100,80),(120,60,30,0)).save(root/'original.png');r=module.compress(root/'original.png',root/'out.webp');self.assertEqual((r['width'],r['height']),(100,80))
   with Image.open(root/'out.webp') as output:self.assertEqual(output.getpixel((0,0))[3],0)
 def test_animation_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);a=Image.new('RGB',(50,50),'red');b=Image.new('RGB',(50,50),'blue');a.save(root/'animated.gif',save_all=True,append_images=[b],duration=100,loop=0)
   with self.assertRaises(ValueError):module.compress(root/'animated.gif',root/'out.webp')
class BatchTests(unittest.TestCase):
 def fixtures(self,root,count=4):
  rows=[]
  for n in range(count):
   source_hash=hashlib.sha256(str(n).encode()).hexdigest();src=root/(str(n)+'.png');dest=root/(source_hash+'.webp')
   Image.new('RGB',(50,40),(n*30,90,120)).save(src);meta=module.compress(src,dest)
   rows.append(dict(meta,entry_key='test-entry',position=n,source_hash=source_hash,status='compressed',local_file=str(dest)))
  return rows
 def test_packages_are_bounded_portable_and_complete(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);rows=self.fixtures(root);batches=pack_batches(rows,root/'packages',max_bytes=1400);self.assertGreater(len(batches),1);positions=[]
   for batch in batches:
    self.assertLessEqual(batch['bytes'],1400)
    with zipfile.ZipFile(root/'packages'/batch['file']) as archive:
     self.assertIsNone(archive.testzip());data=json.loads(archive.read('images.json'))
     for row in data['images']:
      self.assertTrue(row['local_file'].startswith('images/'));self.assertNotIn('url',row);positions.append(row['position']);self.assertEqual(hashlib.sha256(archive.read(row['local_file'])).hexdigest(),row['sha256'])
   self.assertEqual(sorted(positions),list(range(4)))
 def test_detects_changed_compressed_file(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);rows=self.fixtures(root,1);Path(rows[0]['local_file']).write_bytes(b'changed')
   with self.assertRaisesRegex(ValueError,'checksum'):pack_batches(rows,root/'packages')
 def test_reuses_duplicate_file_without_losing_references(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);rows=self.fixtures(root,1);rows.append(dict(rows[0],entry_key='second-entry',position=4));batches=pack_batches(rows,root/'packages')
   with zipfile.ZipFile(root/'packages'/batches[0]['file']) as archive:self.assertEqual(len([name for name in archive.namelist() if name.endswith('.webp')]),1);self.assertEqual(len(json.loads(archive.read('images.json'))['images']),2)
if __name__=='__main__':unittest.main()
