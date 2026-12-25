import importlib.util, tempfile, unittest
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
if __name__=='__main__':unittest.main()
