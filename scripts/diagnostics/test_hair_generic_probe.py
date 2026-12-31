"""Host-side guards; exclusively synthetic bodies, frames and descriptors."""
import copy
import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('generic',Path(__file__).with_name('hair-generic-probe.py'))
probe=importlib.util.module_from_spec(spec);spec.loader.exec_module(probe)

def fixture():
    b=bytearray(b'\xff'*0x400000)
    b[probe.isolated.SITE:probe.isolated.SITE+5]=probe.isolated.SIG
    b[0x10000:0x10044]=b'\x20\x00'+bytes(32)+b'\x20\x00'+bytes(32)
    f=dict(descriptors=[dict(id=0xa000,source=0x10000,top=32,bottom=32,frame=0,flip=0,mapId=0)],
           maps=[[1,0,2,16,0]],frames=[17]*(16*24*32),roster=[255]*1200)
    f['roster'][31*20+7]=16
    return b,f

class GenericHairTest(unittest.TestCase):
    def test_build_and_reference(self):
        b,f=fixture();before=bytes(b)
        patched,budget=probe.build(b,f)
        self.assertEqual(b,before)
        self.assertEqual(len(patched),len(b))
        self.assertEqual(patched[probe.isolated.SITE],0x22)
        self.assertEqual(budget['staging'],4*0x220)
        self.assertEqual(budget['scratch'],192)
        expected=probe.reference(b,f,f['descriptors'][0],16)
        self.assertEqual(expected[2],7)
        self.assertEqual(expected[:2],b'\x20\x00')
        self.assertEqual(expected[34:36],b'\x20\x00')
        for i in range(4):
            self.assertEqual(len(probe.build(b,f,i)[0]),len(b))
        self.assertEqual(sorted(probe.POOL),list(probe.POOL))
        self.assertTrue(all(x+probe.CAP<=y for x,y in zip(probe.POOL,probe.POOL[1:])))
        self.assertLessEqual(probe.POOL[-1]+probe.CAP,probe.W)

    def test_reject_bad_data_and_space(self):
        b,f=fixture()
        for key,value in [('source',0x1fffff),('top',0),('frame',24),('flip',1),('mapId',1)]:
            invalid=copy.deepcopy(f);invalid['descriptors'][0][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):probe.build(b,invalid)
        invalid=copy.deepcopy(f);invalid['maps']=[[1,0,0,0,0]]
        with self.assertRaises(ValueError):probe.build(b,invalid)
        invalid=copy.deepcopy(f);invalid['roster'][0]=32
        with self.assertRaises(ValueError):probe.build(b,invalid)
        with self.assertRaises(ValueError):probe.build(b,f,4)
        b[probe.DESC]=0
        with self.assertRaises(ValueError):probe.build(b,f)
