"""Host-side guard tests; all data here is synthetic."""
import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('probe',Path(__file__).with_name('hair-native-compositor-probe.py'))
probe=importlib.util.module_from_spec(spec);spec.loader.exec_module(probe)

def fixture():
    # A single tile in each half, no supplied game graphics.
    return dict(source=0x10000,actor=0x1900,descriptor=0xc384,nativeBank=0x82,
                nativePointer=0x8000,stage=0xec00,top=32,bottom=32,
                map=[16,17,18]+[65535]*61,compactMap=[1,0,2,16,0],
                drawOrder=[1]*64,headPacked=[17]*32,flip=0,expected=[0]*68)

def rom():
    data=bytearray(b'\xff'*0x400000)
    data[probe.SITE:probe.SITE+5]=probe.SIG
    return data

class HairNativeCompositorTest(unittest.TestCase):
    def test_map_decoder_matches_both_formats(self):
        f=fixture()
        self.assertEqual(probe.decode_map(f['compactMap']),f['map'])
        self.assertEqual(probe.decode_map([255]+[b for v in f['map'] for b in (v&255,v>>8)]),f['map'])
        self.assertEqual(probe.decode_map([1,1,130,18,0])[:5],[65535,18,17,16,65535])
        self.assertEqual(probe.decode_map([0]),[65535]*64)

    def test_reject_invalid_maps(self):
        for data in ([],[255],[1,0,64,0,0],[1,63,1,16,0],[1,0,129,0,0],[2,0,1,0,0,1,0,0,0]):
            with self.subTest(data=data),self.assertRaises(ValueError):probe.decode_map(data)

    def test_build_raw_and_compact_without_mutating_input(self):
        for compact in (False,True):
            original=rom();before=bytes(original)
            patched=probe.build(original,fixture(),compact)
            self.assertEqual(original,before)
            self.assertEqual(len(patched),len(original))
            self.assertEqual(patched[probe.SITE],0x22)

    def test_refuses_bad_hook_map_and_occupied_space(self):
        original=rom()
        f=fixture();f['compactMap']=[0]
        with self.assertRaises(ValueError):probe.build(original,f,True)
        f=fixture();f['headPacked'][0]=0
        with self.assertRaises(ValueError):probe.build(original,f,True)
        original[probe.BASE]=0
        with self.assertRaises(ValueError):probe.build(original,fixture())
        original=rom();original[probe.SITE]=0
        with self.assertRaises(ValueError):probe.build(original,fixture())
        with self.assertRaises(ValueError):probe.build(rom(),[fixture(),fixture()])

    def test_roster_table_and_16_packed_frames(self):
        original=rom()
        f=fixture()
        f['variants']={str(style):dict(headPacked=[style-16|(style-16)<<4]*32,
                                       drawOrder=[style-16]*64,expected=[0]*68)
                       for style in range(16,32)}
        table=[255]*1200
        table[31*20+7]=16
        table[2*20+9]=31
        patched=probe.build(original,[f],True,table)
        self.assertEqual(patched[0x258100+31*20+7],16)
        self.assertEqual(patched[0x258100+2*20+9],31)
        self.assertEqual(patched[0x259800:0x259820],bytes([0]*32))
        self.assertEqual(patched[0x2599e0:0x259a00],bytes([255]*32))
        for invalid in (table[:-1],[32]+table[1:],[15]+table[1:]):
            with self.assertRaises(ValueError):probe.build(original,[f],True,invalid)
        with self.assertRaises(ValueError):probe.build(original,f,True,table)
        with self.assertRaises(ValueError):probe.build(original,[f],False,table)
        f['variants']['31']['headPacked'][0]=0
        with self.assertRaises(ValueError):probe.build(original,[f],True,table)
