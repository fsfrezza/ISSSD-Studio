import struct
import sys
import unittest
import zlib

from competition_screen_probe import png_rgb, FrameAudit
from game_modes_probe import PartialAudit


class VideoTests(unittest.TestCase):
    def test_native_pixel_formats_and_padding(self):
        for fmt, values, bpp in [
            (0, (0x7c00, 0x03e0, 0x001f), 2),
            (1, (0xff0000, 0x00ff00, 0x0000ff), 4),
            (2, (0xf800, 0x07e0, 0x001f), 2),
        ]:
            with self.subTest(fmt=fmt):
                data = b''.join(v.to_bytes(bpp, sys.byteorder) for v in values) + b'\xff'*bpp
                png = png_rgb(data*2, 3, 2, len(data), fmt)
                self.assertEqual(png[:8], b'\x89PNG\r\n\x1a\n')
                self.assertEqual(struct.unpack('>II', png[16:24]), (3, 2))
                size = struct.unpack('>I', png[33:37])[0]
                self.assertEqual(png[37:41], b'IDAT')
                self.assertEqual(zlib.decompress(png[41:41+size]), bytes([0,255,0,0,0,255,0,0,0,255])*2)

    def test_stale_screen_recurrence(self):
        audit=FrameAudit()
        a,b=(0x85,0xc37c),(0x85,0xd337)
        for i,(scene,frame) in enumerate([(a,'a'),(a,'a'),(b,'a'),(b,'b'),(b,'b'),(b,'a'),(a,'a'),(a,'a')]):
            audit.record(scene,frame,i)
        self.assertEqual([x['frame'] for x in audit.recurrences],[5])
        self.assertEqual(len(audit.transitions),2)

    def test_partial_recurrence_candidate(self):
        audit=PartialAudit()
        a,b=(0xa4,0x9d72),(0x8a,0xa105)
        old=bytes([1])*128*64*2
        new=bytes([2])*128*64*2
        partial=bytearray(new)
        for y in range(32):
            partial[y*256:(y+1)*256]=old[y*256:(y+1)*256]
        for i,(scene,sig,pixels) in enumerate([(a,'a',old),(a,'a',old),(b,'b',new),(b,'b',new),(b,'partial',bytes(partial))]):
            audit.record(scene,sig,pixels,128,64,2,i)
        self.assertEqual(len(audit.candidates),1)
        self.assertEqual(audit.candidates[0]['blocks'],16)

    def test_invalid_pitch(self):
        with self.assertRaises(ValueError):
            png_rgb(b'\0'*4, 2, 1, 2, 2)


if __name__ == '__main__':
    unittest.main()
