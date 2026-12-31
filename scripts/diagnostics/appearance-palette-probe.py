"""Read-only palette parity and isolated one-frame dynamic-allocation experiment.

Requires the diagnostic Snes9x build with retro_camera_palette; dynamic tests
also require retro_camera_trace logging D/X/Y/S for WRITE (see documentation).
No project changes or ROM patches. The second diagnostic run flips the kit
selection in WRAM; the optional experiment also writes temporary palette/OAM
buffers. Both run in disposable emulator instances. CGRAM/OAM are read back
after native VBlank.
"""
import argparse
import ctypes as C
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from megacup_probe import Emulator, ELAPSED, MATCH_CLOCK, gameplay_button
from game_modes_probe import ROUTES

ATTR_PC = {0x8098e3, 0x809971, 0x8099e4, 0x809a72}
RENDER_ENTRY = 0x809563
LINE_PAGES = {i * 256 for i in range(5, 27)} - {0x500, 0x1000}
ROOT = Path(__file__).resolve().parents[2]

def enter(e, flip=False):
    e.frames(100)
    e.press('start', 160)
    e.press('start', 380)
    for b, _ in ROUTES['jogatina']:
        e.press(b, 180 if b in ('a', 'b') else 24)
    if e.state() != (0x86, 0xc3eb):
        raise RuntimeError('Announcement screen not reached')
    if flip:
        for off in (0xda4, 0xea4):
            e.write(off, e.read(off) ^ 8)
    for i in range(25):
        e.press('a' if e.state()[0] else gameplay_button(e, i), 120)
        if e.state()[0] == 0 and e.read(ELAPSED) > 0 and e.read(MATCH_CLOCK) > 1:
            return
    raise RuntimeError('Live match not reached')

def palette_ptr(e):
    e.lib.retro_camera_palette.restype = C.c_void_p
    return e.lib.retro_camera_palette()

def cgram(e):
    return list((C.c_uint16 * 256).from_address(palette_ptr(e)))

def match_profiles(e, catalog):
    teams = [e.read(0xda0) // 2, e.read(0xea0) // 2]
    kits = [int(bool(e.read(0xda4) & 8)), int(bool(e.read(0xea4) & 8))]
    expected = [catalog['teams'][teams[side]]['kits'][kits[side]][p] for p in (0, 1) for side in (0, 1)]
    observed = cgram(e)
    actual = [observed[128 + p*16:144 + p*16] for p in range(4)]
    if actual != expected:
        raise RuntimeError('Actual CGRAM differs from project: ' + str([(i, a, b) for i, (a,b) in enumerate(zip(actual,expected)) if a!=b]))
    return dict(teams=teams, kits=kits, palettes_exact=4)

def parse_actor_attributes(trace):
    """Native rendering uses PHAs in a descending OAM buffer. X at the renderer
    entry is the active actor page; subsequent palette writes inherit that actor.
    """
    out = {}
    actor = None
    for line in trace.splitlines():
        m = re.match(r'^WRITE ([0-9a-f]+) ([0-9a-f]+) ([0-9a-f]+) (\d+) D=([0-9a-f]+) X=([0-9a-f]+)', line, re.I)
        if not m:
            continue
        pc, addr, val, width, _, x = (int(v, 16) for v in m.groups())
        if pc == RENDER_ENTRY:
            actor = x
        elif pc in ATTR_PC and width == 1 and actor in LINE_PAGES and 0x1e0 <= addr < 0x3e0 and ((0x3dc - addr) % 4 == 0) and ((val >> 1) & 7) < 4:
            out[addr] = (actor, val)
    return out

def trace_frame(e):
    with tempfile.TemporaryFile(mode='w+b') as f:
        backup = os.dup(2)
        try:
            os.dup2(f.fileno(), 2)
            e.lib.retro_camera_trace(1)
            e.frames(1)
        finally:
            e.lib.retro_camera_trace(0)
            os.dup2(backup, 2)
            os.close(backup)
        f.seek(0)
        return parse_actor_attributes(f.read().decode('ascii', errors='replace'))

def visible_line_attributes(e):
    data = C.string_at(e.ram + 0x1e0, 512)[::-1]
    high = C.string_at(e.ram + 0x3e0, 32)
    out = {}
    for i in range(128):
        x, y, tile, attr = data[i*4:i*4+4]
        ext = (high[i//4] >> ((i%4)*2)) & 3
        if ext & 1:
            x -= 256
        if y >= 240:
            y -= 256
        size = 16 if ext & 2 else 8
        if x < 256 and x+size > 0 and y < 224 and y+size > 0 and (attr>>1&7) < 4:
            out[0x3dc-i*4] = attr
    return out

def actor_identity(e, page):
    side = int(page >= 0x1000)
    index = e.read(page+0x68) & 255
    if not 0 < index < 11:
        raise RuntimeError('Unexpected line actor slot')
    roster = C.c_uint8.from_address(e.ram+(0x3fa4 if side else 0x3f90)+index).value & 31
    if not 0 <= roster < 20 or roster in (0, 11):
        raise RuntimeError('Unexpected roster identity')
    return side, roster

def plan(requests, previous):
    code = """
import {planVisibleAppearance} from './src/core/deluxe-appearance-palette-plan.mjs';
let text='';for await(const chunk of process.stdin)text+=chunk;
const {requests,previous}=JSON.parse(text);
process.stdout.write(JSON.stringify(planVisibleAppearance(requests,previous)));
"""
    result = subprocess.run(['node','--input-type=module','-e',code],input=json.dumps(dict(requests=requests,previous=previous)),text=True,capture_output=True,cwd=ROOT,check=True)
    return json.loads(result.stdout)

def experimental_frame(e,catalog,offset,max_samples):
    profile = match_profiles(e,catalog)
    for step in range(max_samples):
        # Sample continuously changing positions, with native controller input.
        if step:
            e.press(gameplay_button(e,step),30)
        if e.state()[0] != 0:
            continue
        attributed = trace_frame(e)
        visible = visible_line_attributes(e)
        if not visible:
            continue
        unknown={a:v for a,v in visible.items() if a not in attributed or attributed[a][1]!=v}
        # Non-player sprites can borrow a line palette (e.g. shadow). Keep
        # every such palette exact. The proof uses only frames needing slot 0.
        if any((v>>1&7)!=0 for v in unknown.values()):
            continue
        visible={a:v for a,v in visible.items() if a not in unknown}
        pages = list(dict.fromkeys(attributed[a][0] for a in visible))
        try:
            ids = {page:actor_identity(e,page) for page in pages}
        except RuntimeError:
            continue
        sides = [[p for p in pages if ids[p][0]==side] for side in (0,1)]
        target = next((s for s in (0,1) if len(sides[s])>=3 and sides[1-s]),None)
        if target is None:
            continue
        break
    else:
        raise RuntimeError('No unambiguous frame with 3 line actors on one side and an opponent')
    original_cgram = cgram(e)
    original_low = C.string_at(e.ram+0x1e0,512)[::-1]
    original_high = C.string_at(e.ram+0x3e0,32)
    tones = [0,3,6]
    requests = []
    for side in (0,1):
        for i,page in enumerate(sides[side]):
            team = profile['teams'][side];kit = profile['kits'][side]
            palette = list(catalog['teams'][team]['kits'][kit][0])
            if side==target:
                if side!=0 or i%3!=0:
                    palette[2:7] = catalog['tones'][tones[i%3]]['ramp']
            elif side!=0:
                palette[2:7] = catalog['tones'][3]['ramp']
            requests.append(dict(id=str(page),palette=palette))
    if unknown:requests.append(dict(id='native-slot0',palette=original_cgram[128:144]))
    r = plan(requests,[original_cgram[128+i*16:144+i*16] for i in range(4)])
    if not r['ok'] or r['required'] != 4:
        raise RuntimeError('Expected four exact profiles')
    assignment={int(x['id']):x['slot'] for x in r['assignments'] if x['id']!='native-slot0'}
    if unknown and next(x['slot'] for x in r['assignments'] if x['id']=='native-slot0')!=0:
        raise RuntimeError('Native shared slot not retained')
    expected = bytearray(original_low)
    for a,old in visible.items():
        new = (old & 0xf1) | assignment[attributed[a][0]]<<1
        C.c_uint8.from_address(e.ram+a).value = new
        expected[0x3df-a] = new
    if e.read(0x42) not in (0x2c00,0x2e00):
        raise RuntimeError('Unexpected native CGRAM source')
    for upload in r['uploads']:
        for i,v in enumerate(upload['words']):
            e.write(e.read(0x42)+0x100+32*upload['slot']+i*2,v)
    e.write(0x40,e.read(0x40)|0x8000)
    e.frames(1)
    observed=cgram(e)
    ptr=palette_ptr(e)
    actual_oam=C.string_at(ptr+offset,544)
    if actual_oam[:512]!=bytes(expected) or actual_oam[512:]!=original_high:
        raise RuntimeError('OAM verification failed')
    if observed[:128]!=original_cgram[:128] or observed[192:]!=original_cgram[192:]:
        raise RuntimeError('Reserved CGRAM colors changed')
    for item in requests:
        slot=0 if item['id']=='native-slot0' else assignment[int(item['id'])]
        if observed[128+slot*16:144+slot*16][1:]!=item['palette'][1:]:
            raise RuntimeError('Assigned palette not uploaded exactly')
    return dict(frame=e.frame,profiles=4,three_profile_side=target,actors=len(pages),reassigned_obj_entries=len(visible),native_shared_entries=len(unknown),protected_palette_words=192,oam_bytes_exact=544,uploads=len(r['uploads']))

def run(args,rom,catalog):
    out=[]
    for flip in (False,True):
        e=Emulator(args.core,rom)
        try:
            enter(e,flip)
            out.append(match_profiles(e,catalog))
            if args.experiment and not flip:
                dynamic=experimental_frame(e,catalog,args.oam_offset,args.max_samples)
        finally:
            e.close()
    result={'palette_parity':out}
    if args.experiment:result['one_frame_experiment']=dynamic
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--core',required=True)
    p.add_argument('--catalog',required=True)
    p.add_argument('--experiment',action='store_true')
    p.add_argument('--oam-offset',type=int,default=2070)
    p.add_argument('--max-samples',type=int,default=100)
    args=p.parse_args()
    print(json.dumps(run(args,sys.stdin.buffer.read(),json.loads(Path(args.catalog).read_text())),indent=2))
