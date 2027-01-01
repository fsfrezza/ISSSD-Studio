"""Experimental stackless actor-entry palette remap, not used by the Editor.

Keep native slots 0, 1 and 2 intact. For the diagnostic pairing, re-use slot 3
for an additional side-1 skin/hair profile. The renderer sets the palette
once per actor, before emitting its sprites, without pushing a return address
onto the descending OAM buffer. Never export this patch as a production ROM.
"""
import argparse
from collections import Counter
import ctypes as C
import importlib.util
import json
import os
from pathlib import Path
import re
import sys
import tempfile

def load_previous():
    path = Path(__file__).with_name('appearance-native-prototype.py')
    spec = importlib.util.spec_from_file_location('appearance_native_prototype', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def build_prototype(rom, catalog):
    b = bytearray(rom)
    base = 0x3ff000
    if len(b) != 0x400000 or b[base:base+0x800] != b'\xff'*0x800:
        raise ValueError('Expected an unoccupied diagnostic range in a 4 MiB ROM')
    def cpu(pc): return ((pc//32768+128)<<16)|((pc%32768)+32768)
    def long(v): return v.to_bytes(3,'little')
    def word(v): return v.to_bytes(2,'little')
    def patch(pc, expected, data):
        if b[pc:pc+len(expected)] != expected or len(expected) != len(data):
            raise ValueError(f'Incompatible hook at {pc:06x}')
        b[pc:pc+len(data)] = data

    # Execute the original native palette loader before making the additional
    # side-1 palette. The native secondary palette (slot 2) is deliberately
    # retained for the auxiliary 0AA0/0AD0 actors, which use its hair/skin.
    loader = bytearray.fromhex('22 f6 d0 8b 08 c2 30 48')
    guards = []
    for at,v in ((0x7e0da0,62),(0x7e0ea0,4)):
        loader.extend(b'\xaf'+long(at)+b'\xc9'+word(v)+b'\xf0\x03\x82\x00\x00')
        guards.append(len(loader)-2)
    for i in range(16):
        loader.extend(b'\xaf'+long(0x7e2d00+2*i)+b'\x8f'+long(0x7e2d60+2*i))
    for i,v in enumerate([0x7c1f]+catalog['tones'][6]['ramp'],1):
        loader.extend(b'\xa9'+word(v)+b'\x8f'+long(0x7e2d60+2*i))
    for i in guards: loader[i:i+2] = word(len(loader)-i-2)
    loader.extend(bytes.fromhex('68 28 6b'))
    b[base:base+len(loader)] = loader
    patch(0x5d09f,bytes.fromhex('22 f6 d0 8b'),b'\x22'+long(cpu(base)))

    # Both entry paths have A/X=16 bit, actor in X, DP=0 in the audited
    # gameplay routine. Re-emit the displaced LDA/STA, change only palette
    # bits in $0F, then JML back. The existing renderer uses $FC for the
    # current actor; its lifetime is still a pre-production audit item.
    for n,site in enumerate((0x155a,0x1611)):
        entry = base+0x300+n*0x180
        code = bytearray.fromhex('b5 02 85 0e 89 00 08')
        labels, fixes = {}, []
        def emit(s): code.extend(bytes.fromhex(s))
        def branch(op,name):
            code.extend([op,0]); fixes.append((len(code)-1,name))
        def label(name): labels[name] = len(code)
        branch(0xd0,'end')  # native reserved palette
        for at,v in ((0x7e0da0,62),(0x7e0ea0,4)):
            code.extend(b'\xaf'+long(at)+b'\xc9'+word(v)); branch(0xd0,'end')
        emit('8a 89 ff 00'); branch(0xd0,'end')
        emit('c9 00 06'); branch(0x90,'end')
        emit('c9 00 10'); branch(0x90,'side1')
        emit('c9 00 11'); branch(0x90,'end')
        emit('c9 00 1b'); branch(0xb0,'end')
        emit('a9 00 02'); branch(0x80,'assign')
        label('side1')
        emit('86 fc bf 68 00 7e 29 ff 00 c9 01 00'); branch(0x90,'restore')
        emit('c9 0b 00'); branch(0xb0,'restore')
        emit('aa bf 90 3f 7e 29 1f 00 c9 14 00'); branch(0xb0,'restore')
        emit('aa bf'+long(cpu(entry+0x100)).hex()+'29 ff 00 eb a6 fc'); branch(0x80,'assign')
        label('restore'); emit('a6 fc'); branch(0x80,'end')
        label('assign')
        # A high byte = palette attribute bits. TRB clears only bits 1–3,
        # TSB sets the requested bits, then restore the original full A.
        emit('e2 20 a9 0e 14 0f eb 04 0f c2 20')
        label('end'); emit('b5 02')
        code.extend(b'\x5c'+long(cpu(site+4)))
        for i,name in fixes:
            delta = labels[name]-i-1
            if not -128 <= delta < 128: raise ValueError('Branch out of range')
            code[i] = delta&255
        if len(code) >= 0x100: raise ValueError('Diagnostic helper overlaps table')
        b[entry:entry+len(code)] = code
        b[entry+0x100:entry+0x114] = bytes([0,4,6][i%3] for i in range(20))
        patch(site,bytes.fromhex('b5 02 85 0e'),b'\x5c'+long(cpu(entry)))
    return bytes(b)

# All eight native attribute-write sites and both actor entry paths.
ATTR_PCS = {0x8096c0,0x80975b,0x8097d8,0x809877,0x8098e3,0x809971,0x8099e4,0x809a72}
ENTRY_PCS = {0x809563,0x80961a}
WRITE = re.compile(r'^WRITE ([0-9a-f]+) ([0-9a-f]+) ([0-9a-f]+) (\d+) D=([0-9a-f]+) X=([0-9a-f]+)', re.I)

def step_trace(e,button=None):
    with tempfile.TemporaryFile() as f:
        backup=os.dup(2)
        try:
            os.dup2(f.fileno(),2); e.lib.retro_camera_trace(1)
            e.frames(1,button)
        finally:
            e.lib.retro_camera_trace(0); os.dup2(backup,2); os.close(backup)
        f.seek(0)
        return f.read().decode('ascii',errors='replace')

def track_writes(trace, owners, frame):
    """Last write per OAM attribute, including two-byte and stack writes.
    Carry ownership across frames; this is not a claim that all WRAM is OAM."""
    actor=None
    for line in trace.splitlines():
        r=WRITE.match(line)
        if not r: continue
        pc,addr,val,width,dp,x=(int(v,16) for v in r.groups())
        if pc in ENTRY_PCS: actor=x
        if addr>>16 not in (0,0x7e): continue
        addr &= 65535
        for j in range(width):
            a=addr+j
            if 0x1e0<=a<0x3e0 and (0x3dc-a)%4==0:
                owners[a]=(pc,actor,(val>>(8*j))&255,frame)

def audit(rom,catalog,core,frames,oam_offset,flip=False,baseline=False):
    previous=load_previous()
    m=previous.load_probe()
    from megacup_probe import native_menu_state
    e=m.Emulator(core,rom)
    try:
        m.enter(e,flip)
        if [e.read(0xda0)//2,e.read(0xea0)//2] != [31,2]:
            raise RuntimeError('Unexpected match pairing')
        kits=[int(bool(e.read(a)&8)) for a in (0xda4,0xea4)]
        expected=[catalog['teams'][31]['kits'][kits[0]][0],
                  catalog['teams'][2]['kits'][kits[1]][0],
                  catalog['teams'][31]['kits'][kits[0]][1]]
        new=expected[0].copy()
        new[1:7]=[0x7c1f]+catalog['tones'][6]['ramp']
        expected.append(catalog['teams'][2]['kits'][kits[1]][1] if baseline else new)
        pal=m.cgram(e)
        if [pal[128+s*16:144+s*16] for s in range(4)] != expected:
            raise RuntimeError('Native palette parity failed')
        owners={};counts=Counter();errors=Counter();unknown=Counter()
        start_clock=e.read(m.MATCH_CLOCK)
        # Pair each WRAM snapshot with actual OAM from the next frame.
        pending=None
        for step in range(frames+1):
            text=step_trace(e,m.gameplay_button(e,step//30) if step%30<2 else None)
            if pending:
                saved, entries = pending
                if C.string_at(m.palette_ptr(e)+oam_offset,544) == saved:
                    counts['oam_exact_frames']+=1
                    found=set()
                    for a,v,owner,identity in entries:
                        slot=v>>1&7
                        if owner and owner[0] in ATTR_PCS and identity is not None:
                            goal=1 if identity[0] else (0,2,3)[identity[1]%3]
                            if not baseline and slot != goal: errors['actor_palette_mismatch']+=1
                            counts['actor_entries']+=1
                            found.add((identity[0],slot))
                        elif slot==3 and not baseline:
                            unknown[hex(owner[0]) if owner else 'untraced']+=1
                        elif slot==2 and owner and owner[1] in (0xaa0,0xad0):
                            counts['auxiliary_native_slot2_entries']+=1
                    if {(0,0),(0,2),(0,3),(1,1)}<=found:
                        counts['three_plus_one_frames']+=1
                else:counts['oam_not_equal_to_previous_buffer']+=1
            pending=None
            if native_menu_state(e.state()):
                owners.clear()
                continue
            track_writes(text,owners,e.frame)
            entries=[]
            for a,v in m.visible_line_attributes(e).items():
                owner=owners.get(a)
                if owner and owner[2]!=v:owner=None
                identity=None
                if owner and owner[1] in m.LINE_PAGES:
                    try:identity=m.actor_identity(e,owner[1])
                    except RuntimeError:pass
                entries.append((a,v,owner,identity))
            pending=(C.string_at(e.ram+0x1e0,512)[::-1]+C.string_at(e.ram+0x3e0,32),entries)
            if m.cgram(e)[128:192]!=pal[128:192]:
                errors['palette_changed']+=1
        return dict(kits=kits,counts=dict(counts),errors=dict(errors),unclassified_slot3=dict(unknown),
                    clock_start=start_clock,clock_end=e.read(m.MATCH_CLOCK),
                    # compare the entire initial CGRAM except the one changed slot
                    protected_initial=pal[:176]+pal[192:])
    finally:e.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog',required=True)
    parser.add_argument('--core',required=True)
    parser.add_argument('--frames',type=int,default=900)
    parser.add_argument('--oam-offset',type=int,required=True)
    args=parser.parse_args()
    if args.frames<1:parser.error('frames must be positive')
    catalog=json.loads(Path(args.catalog).read_text())
    original=sys.stdin.buffer.read()
    rom=build_prototype(original,catalog)
    results=[]
    for flip in (False,True):
        baseline=audit(original,catalog,args.core,args.frames,args.oam_offset,flip,baseline=True)
        candidate=audit(rom,catalog,args.core,args.frames,args.oam_offset,flip)
        control_pal=baseline.pop('protected_initial')
        candidate_pal=candidate.pop('protected_initial')
        candidate['protected_initial_words_exact']=sum(a==b for a,b in zip(control_pal,candidate_pal))
        candidate['protected_initial_differences']=[
            dict(index=i if i<176 else i+16,native=a,prototype=b)
            for i,(a,b) in enumerate(zip(control_pal,candidate_pal)) if a!=b]
        candidate['native_control']={k:baseline[k] for k in ('counts','clock_start','clock_end')}
        results.append(candidate)
    print(json.dumps(dict(experimental=True,production_ready=False,runs=results),indent=2))
    if any(r['errors'] or r['protected_initial_words_exact']!=240 or not r['counts'].get('three_plus_one_frames') for r in results):sys.exit(1)
