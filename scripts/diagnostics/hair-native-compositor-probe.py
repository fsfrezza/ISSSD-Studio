"""Isolated native 65c816 hair composition / actual VRAM readback.
Uses audited actors/poses and synthetic 64-pixel patterns. Optional native
roster-to-style lookup exercises IDs 16–31. No editor integration or ROM output. Scratch WRAM was unchanged
in the sampled baseline but is NOT a production reservation.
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

BASE=0x3ff000
STAGE=0xec00
WORK=0xee00
MAP=0xee20
SITE=0x2670a
SIG=bytes.fromhex('29 ff 00 85 46')
def cpu(pc):return ((pc//32768+128)<<16)|((pc%32768)+32768)
def word(v):return int(v).to_bytes(2,'little')
def long(v):return int(v).to_bytes(3,'little')

def decode_map(data):
    """Validate packed maps before installing any hook."""
    if not data:raise ValueError('Empty map')
    if data[0]==255:
        if len(data)!=129:raise ValueError('Invalid raw map')
        return [int.from_bytes(bytes(data[i:i+2]),'little') for i in range(1,129,2)]
    if len(data)!=1+4*data[0]:raise ValueError('Invalid packed map size')
    out=[65535]*64;next_start=0
    for i in range(1,len(data),4):
        start,control,lo,hi=data[i:i+4]
        count=(control&63)+1;step=-1 if control&128 else 1;key=lo|hi<<8
        end=key+(count-1)*step
        if control&64 or start<next_start or start+count>64 or not 0<=key<65535 or not 0<=end<65535:
            raise ValueError('Invalid packed run')
        for j in range(count):out[start+j]=key+j*step
        next_start=start+count
    return out

def build_case(b,f,base,compact=False,roster_table=None):
    stage=f.get('stage',STAGE)
    space=0x1000 if roster_table is not None else 0x800
    if b[base:base+space]!=b'\xff'*space or stage not in (0xdb00,STAGE):
        raise ValueError('Diagnostic case/space incompatible')
    size=f['top']+f['bottom']+4
    if size>0x200 or size<4 or len(f['map'])!=64 or len(f['drawOrder'])!=64 or len(f['expected'])!=size:
        raise ValueError('Invalid diagnostic body')
    if f['top']%32 or f['bottom']%32 or any(not 0<=x<=15 for x in f['drawOrder']):
        raise ValueError('Invalid 4bpp fixture')
    for v in f['map']:
        if v==65535:continue
        byte=v>>3
        start,end=(2,f['top']+2) if byte<f['top']+2 else (f['top']+4,size)
        if byte<start or byte+17>=end or (byte-start)%32>14 or (byte-start)%2:
            raise ValueError('Invalid map destination')
    src=cpu(f['source'])
    if (src&0xffff)+size>0x10000:raise ValueError('Body crosses source bank')
    data_map=base+0x400;data_head=base+(0x800 if roster_table is not None else 0x490);data_mask=base+0x510;data_colors=base+0x520
    if compact:
        encoded=bytes(f['compactMap'])
        if decode_map(encoded)!=f['map']:raise ValueError('Packed map parity failed')
        b[data_map:data_map+len(encoded)]=encoded
    else:b[data_map:data_map+128]=b''.join(word(v) for v in f['map'])
    if compact:
        head=bytes(f['headPacked']);flip=f['flip']
        if len(head)!=32 or flip not in (0,64,128,192):raise ValueError('Invalid packed head')
        flip_xor=(7 if flip&64 else 0)|(56 if flip&128 else 0)
        decoded=[(head[(i^flip_xor)//2]>>((i^flip_xor)%2*4))&15 for i in range(64)]
        if decoded!=f['drawOrder']:raise ValueError('Packed head parity failed')
        if roster_table is not None:
            for j,style in enumerate(range(16,32)):
                variant=f['variants'][str(style)]
                packed=bytes(variant['headPacked'])
                if len(packed)!=32 or len(variant['expected'])!=size or [
                    (packed[(i^flip_xor)//2]>>((i^flip_xor)%2*4))&15 for i in range(64)
                ]!=variant['drawOrder']:raise ValueError('Invalid roster frame')
                b[data_head+j*32:data_head+(j+1)*32]=packed
        else:b[data_head:data_head+32]=head
    else:b[data_head:data_head+128]=b''.join(word(v) for v in f['drawOrder'])
    masks=[0xffff^((1<<i)|(1<<(i+8))) for i in range(8)]
    b[data_mask:data_mask+16]=b''.join(word(v) for v in masks)
    colors=[]
    for v in range(16):
        for i in range(8):
            colors.extend([((v&1)<<i)|(((v>>1)&1)<<(i+8)),(((v>>2)&1)<<i)|(((v>>3)&1)<<(i+8))])
    b[data_colors:data_colors+len(colors)*2]=b''.join(word(v) for v in colors)
    # Displaced AND/STA. Normal stack is in $01xx here, not the OAM
    # emitter's temporary stack. Preserve original A/X/Y/DB/P.
    c=bytearray(SIG+bytes.fromhex('08 48 da 5a 8b'))
    labels={};fix=[]
    def emit(s):c.extend(bytes.fromhex(s))
    def imm(op,v):c.extend(bytes([op])+word(v))
    def absop(op,v):imm(op,v)
    def longop(op,v):c.extend(bytes([op])+long(v))
    def label(n):labels[n]=len(c)
    def br(op,n):
        # branch inverted over BRL, or direct BRL
        if op!=0x80:c.extend([op^0x20,3])
        c.append(0x82);fix.append((len(c),n));c.extend(b'\x00\x00')
    imm(0xc9,f['nativeBank']);br(0xd0,'original')
    imm(0xe0,f['descriptor']);br(0xd0,'original')
    emit('7b');imm(0xc9,f['actor']);br(0xd0,'original')
    emit('a5 44');imm(0xc9,f['nativePointer']);br(0xd0,'original')
    for a,v in ((0x7e0da0,62),(0x7e0ea0,4)):
        longop(0xaf,a);imm(0xc9,v);br(0xd0,'original')
    imm(0xc0,0x3200);br(0x90,'original')
    imm(0xc0,0x3250);br(0xb0,'original')
    if roster_table is not None:
        # Read native lineup slot and resolve current roster record. Do not
        # use actor page as a player ID: the lineup can change.
        side=int(f['actor']>=0x1000)
        emit('a5 68');imm(0x29,255);imm(0xc9,1);br(0x90,'original')
        imm(0xc9,11);br(0xb0,'original');emit('aa')
        longop(0xbf,0x7e3fa4 if side else 0x7e3f90);imm(0x29,31)
        br(0xf0,'original');imm(0xc9,11);br(0xf0,'original')
        imm(0xc9,20);br(0xb0,'original')
        # Team word is doubled; team*20 = team*4 + team*16.
        emit('48');longop(0xaf,0x7e0ea0 if side else 0x7e0da0)
        emit('0a');longop(0x8f,0x7f0000+WORK+20)
        emit('0a 0a 18');longop(0x6f,0x7f0000+WORK+20)
        emit('18 63 01 aa 68') # ADC roster on stack, restore stack
        longop(0xbf,cpu(roster_table));imm(0x29,255)
        imm(0xc9,16);br(0x90,'original');imm(0xc9,32);br(0xb0,'original')
        emit('38');imm(0xe9,16);emit('0a 0a 0a 0a 0a');longop(0x8f,0x7f0000+WORK+18)
    # Copy only the bald body block, including its two native length words.
    imm(0xa9,size-1);imm(0xa2,src&0xffff);imm(0xa0,stage)
    c.extend([0x54,0x7f,src>>16]) # MVN, DB becomes 7F
    if compact:
        # Decode the ROM-side format using the 65c816, not the host.
        # Scratch MAP is shared only during the synchronous compositor.
        longop(0xaf,cpu(data_map));imm(0x29,0xff);imm(0xc9,255);br(0xf0,'raw_map')
        absop(0x8d,WORK+10)
        imm(0xa9,0xffff);imm(0xa0,0)
        label('clear_map');absop(0x99,MAP);emit('c8 c8');imm(0xc0,128);br(0xd0,'clear_map')
        absop(0xad,WORK+10);br(0xf0,'map_ready')
        imm(0xa2,1)
        label('run');longop(0xbf,cpu(data_map));absop(0x8d,WORK+12)
        imm(0x29,0xff);emit('0a a8') # start byte to map word offset
        absop(0xad,WORK+12);emit('eb');imm(0x29,0x3f);emit('1a');absop(0x8d,WORK+14)
        imm(0xa9,1);absop(0x8d,WORK+16)
        absop(0xad,WORK+12);br(0x10,'ascending')
        imm(0xa9,0xffff);absop(0x8d,WORK+16)
        label('ascending');longop(0xbf,cpu(data_map)+2)
        emit('e8 e8 e8 e8')
        label('run_pixel');absop(0x99,MAP);emit('c8 c8 18');absop(0x6d,WORK+16)
        absop(0xce,WORK+14);br(0xd0,'run_pixel')
        absop(0xce,WORK+10);br(0xd0,'run');br(0x80,'map_ready')
        label('raw_map')
        imm(0xa9,127);imm(0xa2,(cpu(data_map)+1)&0xffff);imm(0xa0,MAP)
        c.extend([0x54,0x7f,cpu(data_map)>>16])
        label('map_ready')
    imm(0xa0,0)
    label('pixel')
    emit('bb')
    if compact:absop(0xbd,MAP)
    else:longop(0xbf,cpu(data_map))
    imm(0xc9,0xffff);br(0xf0,'next')
    absop(0x8d,WORK)
    if compact:
        # Canonical 32-byte frame, flip both axes by XOR on pixel index.
        # The two nibbles preserve the 16 palette indices independently.
        emit('98 4a');imm(0x49,flip_xor);emit('4a')
        if roster_table is not None:
            emit('08 18');absop(0x6d,WORK+18);emit('aa 28')
        else:emit('aa')
        longop(0xbf,cpu(data_head));br(0x90,'low_nibble')
        emit('4a 4a 4a 4a')
        label('low_nibble');imm(0x29,15)
    else:longop(0xbf,cpu(data_head))
    br(0xf0,'next')
    # A = pixel value. Multiply by 8 and combine with destination bit.
    emit('0a 0a 0a');absop(0x8d,WORK+2)
    absop(0xad,WORK);imm(0x29,7);emit('0a aa')
    longop(0xbf,cpu(data_mask));absop(0x8d,WORK+4)
    absop(0xad,WORK);imm(0x29,7);absop(0x0d,WORK+2);emit('0a 0a aa')
    longop(0xbf,cpu(data_colors));absop(0x8d,WORK+6)
    longop(0xbf,cpu(data_colors)+2);absop(0x8d,WORK+8)
    absop(0xad,WORK);emit('4a 4a 4a aa')
    absop(0xbd,stage);absop(0x2d,WORK+4);absop(0x0d,WORK+6);absop(0x9d,stage)
    absop(0xbd,stage+16);absop(0x2d,WORK+4);absop(0x0d,WORK+8);absop(0x9d,stage+16)
    label('next');emit('c8 c8');imm(0xc0,128);br(0xd0,'pixel')
    # Restore registers, then redirect the first record already started
    # and the remaining native queue builder to the composed WRAM block.
    emit('ab 7a fa 68 28')
    imm(0xa9,stage);emit('85 44 1a 1a 99 06 00')
    imm(0xa9,0x007f);emit('85 46 6b')
    label('original');emit('ab 7a fa 68 28 6b')
    for at,n in fix:
        d=labels[n]-at-2;c[at:at+2]=(d&65535).to_bytes(2,'little')
    if len(c)>0x400:raise ValueError('Code overlaps diagnostic tables')
    b[base:base+len(c)]=c

def build(rom,fixtures,compact=False,roster_table=None):
    b=bytearray(rom)
    if len(b)!=0x400000 or b[SITE:SITE+len(SIG)]!=SIG:
        raise ValueError('Diagnostic hook incompatible')
    if isinstance(fixtures,dict):
        if roster_table is not None:raise ValueError('Roster mode requires multi-pose fixture')
        build_case(b,fixtures,BASE,compact)
        entry=BASE
    else:
        # Separate diagnostic reservation, do not use a hole in production.
        entry=0x258000
        stride=0x1000 if roster_table is not None else 0x800
        extent=stride*(len(fixtures)+1)
        if not 1<=len(fixtures)<=4 or b[entry:entry+extent]!=b'\xff'*extent:
            raise ValueError('Multi-pose diagnostic range occupied')
        if len({f['descriptor'] for f in fixtures})!=len(fixtures):
            raise ValueError('Duplicate dispatcher descriptor')
        table_pc=entry+0x100 if roster_table is not None else None
        if roster_table is not None:
            if not compact or len(roster_table)!=60*20 or any(v!=255 and not 16<=v<32 for v in roster_table):
                raise ValueError('Invalid diagnostic roster table')
            b[table_pc:table_pc+len(roster_table)]=bytes(roster_table)
        # Dispatch without changing the width or condition flags seen by
        # the original AND/STA. A single JSL returns from either case.
        dispatch=bytearray(b'\x08')
        for i,f in enumerate(fixtures):
            base=entry+stride*(i+1)
            build_case(b,f,base,compact,table_pc)
            dispatch.extend(b'\xe0'+word(f['descriptor'])+b'\xd0\x05\x28\x5c'+long(cpu(base)))
        dispatch.extend(b'\x28'+SIG+b'\x6b')
        b[entry:entry+len(dispatch)]=dispatch
    b[SITE:SITE+5]=b'\x22'+long(cpu(entry))+b'\xea'
    return bytes(b)

def load_probe():
    path=Path(__file__).with_name('appearance-palette-probe.py')
    spec=importlib.util.spec_from_file_location('appearance_palette_probe',path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module

ASSET=re.compile(r'^ASSET ([0-9a-f]+) ([0-9a-f]+) ([0-9a-f]+) ([0-9a-f]+)$',re.I)
def run_single(rom,f,core,frames):
    m=load_probe();e=m.Emulator(core,rom);counts=Counter();errors=Counter()
    expected=bytes(f['expected']);top=f['top'];bottom=f['bottom']
    try:
        m.enter(e)
        if [e.read(0xda0)//2,e.read(0xea0)//2]!=[31,2]:raise RuntimeError('Wrong pairing')
        clock_start=e.read(m.MATCH_CLOCK)
        for step in range(frames):
            with tempfile.TemporaryFile() as log:
                backup=os.dup(2)
                try:
                    os.dup2(log.fileno(),2);e.lib.retro_trace_obj_assets(1)
                    e.frames(1,m.gameplay_button(e,step//30) if step%30<2 else None)
                finally:
                    e.lib.retro_trace_obj_assets(0);os.dup2(backup,2);os.close(backup)
                log.seek(0);lines=log.read().decode('ascii',errors='replace').splitlines()
            dmas=[tuple(int(v,16) for v in a.groups()) for line in lines if (a:=ASSET.match(line))]
            if not any(bank==0x7f and STAGE<=src<STAGE+len(expected) for bank,src,dest,n in dmas):continue
            counts['frames_with_staged_dma']+=1
            vram=C.string_at(e.lib.retro_get_memory_data(3),65536)
            # Check actual VRAM after native DMA, excluding a part overwritten by
            # a later transfer in the same frame. Headers are not uploaded.
            for i,(bank,src,dest,n) in enumerate(dmas):
                if bank!=0x7f or not STAGE<=src<STAGE+len(expected):continue
                offset=src-STAGE
                if (offset,n) not in ((2,top),(top+4,bottom)):
                    errors['unexpected_dma_geometry']+=1;continue
                lo,hi=dest*2,dest*2+n
                if any(lo<d*2+l and d*2<hi for _,_,d,l in dmas[i+1:]):
                    counts['later_overwritten_parts']+=1;continue
                if vram[lo:hi]!=expected[offset:offset+n]:
                    errors['vram_bytes_differ']+=1
                else:
                    counts['parts_exact']+=1;counts['bytes_exact']+=n
            if C.string_at(e.ram+0x10000+STAGE,len(expected))==expected:counts['stage_exact_frames']+=1
            else:errors['stage_bytes_differ']+=1
        return dict(counts=dict(counts),errors=dict(errors),clock_start=clock_start,clock_end=e.read(m.MATCH_CLOCK))
    finally:e.close()


QUEUE=re.compile(r'^WRITE (84e716|84e726|84e762) 7e([0-9a-f]+) ([0-9a-f]+) 2 D=([0-9a-f]+) X=([0-9a-f]+) Y=([0-9a-f]+)',re.I)
def run_multi(rom,fixtures,core,frames,roster_table=None,swap=False,swap_frame=None):
    m=load_probe();e=m.Emulator(core,rom);counts=Counter();errors=Counter()
    by_identity={(f['actor'],f['descriptor']):f for f in fixtures}
    stages={f['stage'] for f in fixtures};queued={};pending=[];swap_done=False
    def parse_lines(lines):
        transfers=[]
        for line in lines:
            q=QUEUE.match(line)
            if q:
                pc,addr,v,actor,desc,y=(int(x,16) for x in q.groups())
                if pc==0x84e716:
                    if v!=0x7f80:queued.pop(y,None);continue
                    f=by_identity.get((actor,desc))
                    if not f:errors['unexpected_staged_actor']+=1;continue
                    if roster_table is not None:
                        side,roster=m.actor_identity(e,actor)
                        team=e.read(0xea0 if side else 0xda0)//2
                        style=roster_table[team*20+roster]
                        if not 16<=style<32:
                            errors['unexpected_style']+=1;continue
                        f={**f,**f['variants'][str(style)],'style':style,'roster':roster}
                        counts[f'selected_{team}_{roster}_{style}']+=1
                    stage=f['stage']
                    if any(p[0]['stage']==stage for p in pending) or any(z['stage']==stage for z in queued.values()):
                        errors['stage_reused_before_dma']+=1
                    queued[y]=f
                    counts['staged_'+hex(actor)+'_'+hex(desc)]+=1
                elif pc==0x84e726 and y in queued:
                    f=queued[y];pending.append((f,2,v,f['top']))
                elif pc==0x84e762 and y-10 in queued:
                    f=queued.pop(y-10);pending.append((f,f['top']+4,v,f['bottom']))
                    counts['max_pending_parts']=max(counts['max_pending_parts'],len(pending))
                continue
            a=ASSET.match(line)
            if not a:continue
            bank,src,dest,n=(int(x,16) for x in a.groups())
            hit=None
            if bank==0x7f and any(stage<=src<stage+0x200 for stage in stages):
                k=next((i for i,(f,off,d,size) in enumerate(pending) if src==f['stage']+off and d==dest and size==n),None)
                if k is None:
                    errors['unmatched_staged_dma']+=1
                    print('UNMATCHED',line,'pending',[(x[0]['actor'],x[1:]) for x in pending],file=sys.stderr)
                else:hit=pending.pop(k)
            transfers.append((dest,n,hit))
        return transfers
    def capture(action):
        with tempfile.TemporaryFile() as log:
            backup=os.dup(2)
            try:
                os.dup2(log.fileno(),2);e.lib.retro_trace_obj_assets(1);e.lib.retro_camera_trace(1)
                action()
            finally:
                e.lib.retro_camera_trace(0);e.lib.retro_trace_obj_assets(0);os.dup2(backup,2);os.close(backup)
            log.seek(0)
            return parse_lines(line.decode('ascii',errors='replace').rstrip() for line in log)
    try:
        warmup=capture(lambda:m.enter(e))
        warmup_counts=dict(counts)
        warmup_counts['consumed_parts']=sum(t[2] is not None for t in warmup)
        warmup_counts['pending_parts_at_entry']=len(pending)
        counts.clear()
        if [e.read(0xda0)//2,e.read(0xea0)//2]!=[31,2]:raise RuntimeError('Wrong pairing')
        clock_start=e.read(m.MATCH_CLOCK)
        for step in range(frames):
            if swap and step==(frames//2 if swap_frame is None else swap_frame):
                # Controlled substitution-table perturbation, not a native
                # substitution-menu test. Never change actor graphics via host.
                for a,b in ((0x3f90+7,0x3f90+12),(0x3fa4+9,0x3fa4+13)):
                    pa=C.c_uint8.from_address(e.ram+a);pb=C.c_uint8.from_address(e.ram+b)
                    pa.value,pb.value=pb.value,pa.value
                swap_done=True
                counts['swap_at_frame']=step
            transfers=capture(lambda:e.frames(1,m.gameplay_button(e,step//30) if step%30<2 else None))
            if not any(x[2] for x in transfers):continue
            counts['frames_with_staged_dma']+=1
            vram=C.string_at(e.lib.retro_get_memory_data(3),65536)
            seen=set()
            for i,(dest,n,hit) in enumerate(transfers):
                if not hit:continue
                f,offset,_,_=hit;lo,hi=dest*2,dest*2+n
                seen.add(f['actor'])
                if any(lo<d*2+l and d*2<hi for d,l,_ in transfers[i+1:]):
                    counts['later_overwritten_parts']+=1;continue
                if vram[lo:hi]!=bytes(f['expected'][offset:offset+n]):errors['vram_bytes_differ']+=1
                else:
                    counts['parts_exact']+=1;counts['bytes_exact']+=n
                    counts['exact_'+hex(f['actor'])+'_'+hex(f['descriptor'])]+=1
                    if roster_table is not None:
                        counts[f"exact_style_{f['actor']:x}_{f['roster']}_{f['style']}"]+=1
            if len(seen)>1:counts['frames_with_two_staged_actors']+=1
        return dict(counts=dict(counts),errors=dict(errors),pending_parts_at_stop=len(pending),roster_swap=swap_done,warmup=warmup_counts,clock_start=clock_start,clock_end=e.read(m.MATCH_CLOCK))
    finally:e.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fixture',required=True)
    p.add_argument('--core',required=True)
    p.add_argument('--frames',type=int,default=900)
    p.add_argument('--compact',action='store_true')
    p.add_argument('--roster-swap',action='store_true')
    p.add_argument('--swap-frame',type=int)
    args=p.parse_args();f=json.loads(Path(args.fixture).read_text());table=None
    if isinstance(f,dict) and 'fixtures' in f:
        table=f['table'];f=f['fixtures']
    if args.swap_frame is not None and (not args.roster_swap or not 0<=args.swap_frame<args.frames):p.error('Swap frame requires roster swap and must be inside sample')
    if args.roster_swap and table is None:p.error('Roster swap requires roster fixture')
    if args.frames<1:p.error('frames must be positive')
    rom=build(sys.stdin.buffer.read(),f,args.compact,table)
    r=run_single(rom,f,args.core,args.frames) if isinstance(f,dict) else run_multi(rom,f,args.core,args.frames,table,args.roster_swap,args.swap_frame)
    print(json.dumps(dict(experimental=True,production_ready=False,compact=args.compact,roster_lookup=table is not None,fixtures=[dict(actor=z['actor'],descriptor=z['descriptor'],pattern=z['pattern'],changed_body_bytes=z['changed']) for z in ([f] if isinstance(f,dict) else f)],result=r),indent=2))
    if r['errors'] or r['counts'].get('parts_exact',0)<2:sys.exit(1)
    if isinstance(f,list) and any(r['counts'].get('exact_'+hex(z['actor'])+'_'+hex(z['descriptor']),0)<2 for z in f):
        sys.exit('Not all fixture poses reached VRAM')
    if args.roster_swap and not all(r['counts'].get(f'exact_style_{actor:x}_{roster}_{table[team*20+roster]}',0) for actor,team,roster in ((0xc00,31,7),(0xc00,31,12),(0x1900,2,9),(0x1900,2,13))):
        sys.exit('Not all lineup identities reached VRAM')
