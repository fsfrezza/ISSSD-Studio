"""Isolated autonomous palette prototype, NOT part of the editor compiler.

Takes a locally supplied compiled Deluxe ROM and a project palette catalogue.
Builds the patch in memory. Runs the diagnostic route with deterministic
controller input. Only the optional second run toggles the kit-selection bit
before kickoff (the palette/attribute changes themselves run on the SNES CPU).
Fixed three-plus-one profile allocation; does not solve shared palette users,
saturation, timing, other modes, or arbitrary player colors. Never distribute
the resulting ROM as a production build.
"""
import argparse
from collections import Counter
import ctypes as C
import importlib.util
import json
from pathlib import Path
import sys

def build_prototype(rom, catalog, team1=31, team2=2):
    if not 0 <= team1 < len(catalog['teams']) or not 0 <= team2 < len(catalog['teams']):
        raise ValueError('Team index out of catalogue')
    b=bytearray(rom)
    assert len(b)==0x400000, 'Requires expanded 4 MiB diagnostic input'
    base=0x3ff000
    assert b[base:base+0x800]==b'\xff'*0x800, 'Diagnostic range is occupied'
    def addr(pc):return ((pc//0x8000+0x80)<<16)|((pc%0x8000)+0x8000)
    def long(a):return a.to_bytes(3,'little')
    def word(a):return a.to_bytes(2,'little')
    def jsl(pc):return b'\x22'+long(addr(pc))
    def patch(pc,sig,val):
     assert b[pc:pc+len(sig)]==sig,(hex(pc),b[pc:pc+len(sig)].hex())
     assert len(sig)==len(val)
     b[pc:pc+len(val)]=val
    # palette loader: preserve post-call state and copy both kit palettes unchanged.
    p=bytearray.fromhex('22 f6 d0 8b 08 c2 30 48')
    # Only in pairing 31/2. Branch past body if not equal (BRL).
    def guard(a,v):
     p.extend(b'\xaf'+long(0x7e0000+a)+b'\xc9'+word(v)+b'\xf0\x03\x82\x00\x00'); return len(p)-2
    guards=[guard(0xda0,team1*2),guard(0xea0,team2*2)]
    for i in range(16):
     p.extend(b'\xaf'+long(0x7e2d00+2*i)+b'\x8f'+long(0x7e2d40+2*i)+b'\x8f'+long(0x7e2d60+2*i))
    for slot, tone, hair in [(2,0,0x03ff),(3,6,0x7c1f)]:
     for i,v in enumerate([hair]+catalog['tones'][tone]['ramp'],1):
      p.extend(b'\xa9'+word(v)+b'\x8f'+long(0x7e2d00+slot*32+i*2))
    for i in guards:p[i:i+2]=word(len(p)-i-2)
    p.extend(bytes.fromhex('68 28 6b'))
    patch(0x5d09f,bytes.fromhex('22 f6 d0 8b'),jsl(base))
    b[base:base+len(p)]=p
    # Attribute helper. Original EOR then preserve flags and registers; only eligible
    # exact actor pages mapped by FC. 8-bit A, 16-bit X, DP=0 (verified trace).
    entry=base+0x300
    h=bytearray.fromhex('29 c1 45 0f 08 89 08')
    labels={}; fix=[]
    def emit(s):h.extend(bytes.fromhex(s))
    def jump(op,l):h.extend([op,0]);fix.append((len(h)-1,l))
    def label(l):labels[l]=len(h)
    jump(0xd0,'fast') # >=4 untouched
    emit('48 da c2 20') # preserve A and X
    # Guard the selected pairing; DP=0 is an experimentally observed precondition.
    for a,v in [(0xda0,team1*2),(0xea0,team2*2)]:
     h.extend(b'\xaf'+long(0x7e0000+a)+b'\xc9'+word(v));jump(0xd0,'skip')
    emit('a5 fc 89 ff 00');jump(0xd0,'skip')
    emit('c9 00 06');jump(0x90,'skip')
    emit('c9 00 10');jump(0x90,'side1')
    emit('c9 00 11');jump(0x90,'skip')
    emit('c9 00 1b');jump(0xb0,'skip')
    emit('e2 20 a9 02');jump(0x80,'set')
    label('side1')
    emit('aa bf 68 00 7e 29 ff 00 c9 01 00');jump(0x90,'skip')
    emit('c9 0b 00');jump(0xb0,'skip')
    emit('aa bf 90 3f 7e 29 1f 00 c9 14 00');jump(0xb0,'skip')
    emit('aa e2 20');h.extend(b'\xbf'+long(addr(entry+0x100)));jump(0x80,'set')
    label('skip');emit('e2 20 fa 68 28 6b')
    # A=palette bits. To OR into original attr and avoid scratch, use stack-relative
    # original byte at S+3 (PHX two bytes). Replace it, restore.
    label('set')
    emit('48 a3 04 29 f1 03 01 83 04 68 fa 68 28 6b')
    label('fast');emit('28 6b')
    for i,l in fix:
     d=labels[l]-i-1
     assert -128<=d<128,(l,d)
     h[i]=d&255
    b[entry:entry+len(h)]=h
    b[entry+0x100:entry+0x114]=bytes([0,4,6][i%3] for i in range(20))
    for a in (0x18de,0x196c,0x19df,0x1a6d):patch(a,bytes.fromhex('29 c1 45 0f'),jsl(entry))
    return bytes(b)


def load_probe():
    path = Path(__file__).with_name('appearance-palette-probe.py')
    spec = importlib.util.spec_from_file_location('appearance_palette_probe', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def obj_pixels(vram, low, high, index, base, select):
    """4bpp color indices for size mode 0 (8x8 or 16x16)."""
    attr = low[index*4+3]
    name = low[index*4+2] + 256*(attr&1)
    large = bool(high[index//4] >> ((index%4)*2) & 2)
    indices = set()
    for ty in range(1+large):
        for tx in range(1+large):
            tile = ((name&0x1f0) | ((name+tx)&15)) + ty*16
            tile &= 511
            loc = (base+tile*32+(select if tile&256 else 0))&65535
            for y in range(8):
                for x in range(8):
                    indices.add(sum(
                        ((vram[(loc+(p//2)*16+2*y+p%2)&65535]>>(7-x))&1)<<p
                        for p in range(4)
                    ))
    return indices


def audit(rom, catalog, core, samples, oam_offset, flip=False, obj_offsets=None):
    m = load_probe()
    e = m.Emulator(core, rom)
    try:
        m.enter(e, flip)
        assert [e.read(0xda0)//2, e.read(0xea0)//2] == [31, 2]
        kits = [int(bool(e.read(a)&8)) for a in (0xda4, 0xea4)]
        pal = m.cgram(e)
        for side, team in enumerate((31,2)):
            assert pal[128+side*16:144+side*16] == catalog['teams'][team]['kits'][kits[side]][0]
        for slot, tone, hair in [(2,0,0x03ff),(3,6,0x7c1f)]:
            expected = pal[128:144].copy()
            expected[1:7] = [hair] + catalog['tones'][tone]['ramp']
            assert pal[128+slot*16:144+slot*16] == expected
        counts, unknown, errors = Counter(), Counter(), Counter()
        examples = []
        for step in range(samples):
            if step:
                e.press(m.gameplay_button(e,step),30)
            if e.state()[0] != 0:
                continue
            attrs, vis = m.trace_frame(e), m.visible_line_attributes(e)
            rows = {}
            unclassified = []
            for a, v in vis.items():
                if a not in attrs or attrs[a][1] != v:
                    unknown[v>>1&7] += 1
                    if v>>1&7 in (2,3):
                        unclassified.append(a)
                    continue
                try:
                    identity = m.actor_identity(e, attrs[a][0])
                except RuntimeError:
                    errors['identity'] += 1
                    continue
                goal = 1 if identity[0] else (0,2,3)[identity[1]%3]
                if v>>1&7 != goal:
                    errors['wrong_assignment'] += 1
                rows.setdefault(identity,set()).add(v>>1&7)
                counts['identified_entries'] += 1
            side1 = {slot for k,r in rows.items() if k[0]==0 for slot in r}
            if len(side1)==3 and any(k[0]==1 for k in rows):
                counts['three_plus_one_frames'] += 1
                if not examples:
                    examples.append(dict(frame=e.frame, actors=[
                        [side, roster, sorted(r)] for (side,roster),r in rows.items()
                    ]))
            low = C.string_at(e.ram+0x1e0,512)[::-1]
            high = C.string_at(e.ram+0x3e0,32)
            e.frames(1)
            ptr = m.palette_ptr(e)
            if C.string_at(ptr+oam_offset,544) != low+high:
                errors['oam_mismatch'] += 1
            elif obj_offsets is not None and unclassified:
                bo, so, zo = obj_offsets
                base = C.c_uint16.from_address(ptr+bo).value
                select = C.c_uint16.from_address(ptr+so).value
                size = C.c_uint8.from_address(ptr+zo).value
                if size != 0:
                    errors['unsupported_obj_size'] += 1
                else:
                    vram_ptr = e.lib.retro_get_memory_data(3)
                    if not vram_ptr or e.lib.retro_get_memory_size(3) != 65536:
                        raise RuntimeError('Diagnostic VRAM is unavailable')
                    vram = C.string_at(vram_ptr,65536)
                    for a in unclassified:
                        counts['unclassified_changed_slot_tiles'] += 1
                        if obj_pixels(vram,low,high,(0x3dc-a)//4,base,select) & set(range(1,7)):
                            counts['unclassified_using_skin_or_hair_indices'] += 1
            counts['frames'] += 1
            if m.cgram(e)[128:192] != pal[128:192]:
                errors['cgram_changed'] += 1
        return dict(kits=kits, counts=dict(counts), unknown_by_slot=dict(unknown),
                    errors=dict(errors), examples=examples)
    finally:
        e.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--catalog', required=True)
    p.add_argument('--core', required=True)
    p.add_argument('--samples', type=int, default=80)
    p.add_argument('--oam-offset', type=int, required=True,
                   help='Build-specific CGDATA to OAMData offset in diagnostic core')
    p.add_argument('--obj-offsets', type=int, nargs=3,
                   metavar=('BASE','SELECT','SIZE'),
                   help='Optional build-specific offsets of OBJNameBase/Select/SizeSelect relative to CGDATA')
    args = p.parse_args()
    if args.samples <= 0:
        p.error('samples must be positive')
    catalog = json.loads(Path(args.catalog).read_text())
    rom = build_prototype(sys.stdin.buffer.read(), catalog)
    results = [audit(rom,catalog,args.core,args.samples,args.oam_offset,flip,args.obj_offsets)
               for flip in (False, True)]
    print(json.dumps(dict(experimental=True, production_ready=False, runs=results),indent=2))
    if any(r['errors'].get('wrong_assignment') or not r['counts'].get('three_plus_one_frames') for r in results):
        sys.exit(1)
