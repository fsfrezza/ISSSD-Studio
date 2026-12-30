import struct
import sys
import unittest
import zlib

from competition_screen_probe import png_rgb, FrameAudit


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

    def test_invalid_pitch(self):
        with self.assertRaises(ValueError):
            png_rgb(b'\0'*4, 2, 1, 2, 2)


if __name__ == '__main__':
    unittest.main()
