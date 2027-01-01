"""Generic native hair compositor experiment. Uses local ROM and synthetic frames.
No ROM is emitted; chosen ROM and WRAM intervals are diagnostic only.
"""
import argparse
from collections import Counter, defaultdict
from statistics import median
import ctypes as C
import importlib.util
import json
import os
from pathlib import Path
import re
import sys
import tempfile

spec=importlib.util.spec_from_file_location('isolated',Path(__file__).with_name('hair-native-compositor-probe.py'))
isolated=importlib.util.module_from_spec(spec);spec.loader.exec_module(isolated)
cpu,word,long=isolated.cpu,isolated.word,isolated.long
CODE=0x258000
DESC=0x380000
MAPDATA=0x388000
FRAMES=0x390000
FRAMES_REV=0x398000
POOL=(0xdb00,0xdd20,0xeb00,0xed20)
CAP=0x220
W=0xef40
M=0xef80
QSTART=0x3200
QEND=0x3250
QUEUE=20
STAGE=22
DESCRIPTOR=24
MAPOFF=26
SIZE=28
TOP=30
BOTTOM=32
FLIP=34
SOURCE=36
BANKFRAME=38
STYLE=18

def row_runs(part):
    """Split contiguous geometry at source row and destination byte boundaries."""
    pixels=isolated.decode_map(part);runs=[];i=0
    while i<64:
        if pixels[i]==65535:i+=1;continue
        start=i;key=pixels[i]
        step=-1 if i+1<64 and (i+1)//8==i//8 and pixels[i+1]==key-1 else 1
        i+=1
        while i<64 and i//8==start//8 and pixels[i]==key+(i-start)*step and pixels[i]>>3==key>>3:i+=1
        shift=(key&7)-(start%8 if step==1 else 7-start%8)
        mask=sum(1<<((key+j*step)&7) for j in range(i-start))
        runs.append((start//8|(128 if step==-1 else 0),abs(shift)|(128 if shift<0 else 0),key>>3,mask))
    out=bytearray([len(runs)])
    for row,shift,dest,mask in runs:out.extend(bytes([row,shift])+word(dest)+bytes([mask]))
    return bytes(out)

def plane_rows(frames,reverse=False):
    out=bytearray()
    for pos in range(0,len(frames),4):
        values=[(frames[pos+i//2]>>((i%2)*4))&15 for i in range(8)]
        mask=lo=hi=0
        for i,v in enumerate(values):
            bit=1<<(7-i if reverse else i)
            if v:mask|=bit
            lo|=((v&1)*bit)|(((v>>1)&1)*bit<<8)
            hi|=(((v>>2)&1)*bit)|(((v>>3)&1)*bit<<8)
        out.extend(word(mask|(mask<<8))+word(lo)+word(hi))
    return bytes(out)

def catalog(rom,f,compose_mode='pixels'):
    descriptors=sorted(f['descriptors'],key=lambda d:d['id'])
    if not descriptors or len({d['id'] for d in descriptors})!=len(descriptors):raise ValueError('Duplicate or empty descriptor catalog')
    lo,hi=descriptors[0]['id'],descriptors[-1]['id']
    if not 0x8000<=lo<=hi<=0xffff:raise ValueError('Invalid descriptor range')
    index=bytearray(b'\xff'*((hi-lo+1)*2));records=bytearray();maps=bytearray();offsets=[]
    for part in f['maps']:
        offsets.append(len(maps));isolated.decode_map(part);maps.extend(row_runs(part) if compose_mode=='rows' else part)
    if len(maps)>0x8000:raise ValueError('Map bank overflow')
    for d in descriptors:
        size=d['top']+d['bottom']+4;pc=d['source'];src=cpu(pc)
        if not 0<=pc<0x200000 or min(d['top'],d['bottom'])<=0 or size>CAP or (src&65535)+size>65536 or d['top']%32 or d['bottom']%32:
            raise ValueError('Invalid body geometry')
        if rom[pc:pc+2]!=word(d['top']) or rom[pc+d['top']+2:pc+d['top']+4]!=word(d['bottom']):
            raise ValueError('Body size mismatch')
        if not 0<=d['mapId']<len(offsets) or not 0<=d['frame']<24 or d['flip'] not in (0,64,128,192):
            raise ValueError('Invalid descriptor')
        for v in isolated.decode_map(f['maps'][d['mapId']]):
            if v==65535:continue
            byte=v>>3;start,end=(2,d['top']+2) if byte<d['top']+2 else (d['top']+4,size)
            if byte<start or byte+17>=end or (byte-start)%32>14 or (byte-start)%2:raise ValueError('Invalid planar destination')
        at=(d['id']-lo)*2;index[at:at+2]=word(len(records))
        flip=((128 if d['flip']&64 else 0)|(7 if d['flip']&128 else 0)) if compose_mode=='rows' else ((7 if d['flip']&64 else 0)|(56 if d['flip']&128 else 0))
        records.extend(b''.join(word(x) for x in (src&65535,(src>>16)|(d['frame']<<8),size,d['top'],d['bottom'],offsets[d['mapId']],flip)))
    data=index+records
    if len(data)>0x8000:raise ValueError('Descriptor bank overflow')
    if len(f['frames'])!=16*24*32 or len(f['roster'])!=1200 or any(v!=255 and not 16<=v<32 for v in f['roster']):raise ValueError('Invalid frame/roster table')
    return lo,hi,len(index),bytes(data),bytes(maps)

def build(rom,f,rotate_pool=0,copy_mode="word",queue_end=QEND,compose_mode="pixels"):
    if compose_mode not in ('pixels','rows') or copy_mode not in ('word','mvn') or not QEND<=queue_end<=QSTART+10*16 or (queue_end-QSTART)%10:
        raise ValueError('Invalid diagnostic copy/queue limit')
    b=bytearray(rom)
    if len(b)!=0x400000 or b[isolated.SITE:isolated.SITE+5]!=isolated.SIG:raise ValueError('Incompatible diagnostic hook')
    for p in (CODE,DESC,MAPDATA,FRAMES)+((FRAMES_REV,) if compose_mode=='rows' else ()):
        if b[p:p+0x8000]!=b'\xff'*0x8000:raise ValueError('Occupied diagnostic bank')
    lo,hi,index_size,descs,maps=catalog(rom,f,compose_mode)
    b[DESC:DESC+len(descs)]=descs;b[MAPDATA:MAPDATA+len(maps)]=maps
    if compose_mode=='rows':
        for bank,reverse in ((FRAMES,False),(FRAMES_REV,True)):
            rows=plane_rows(f['frames'],reverse);b[bank:bank+len(rows)]=rows
        roster=FRAMES+len(rows);frame_bytes=2*len(rows);table_bytes=0
    else:
        b[FRAMES:FRAMES+len(f['frames'])]=bytes(f['frames'])
        roster=FRAMES+0x3000;frame_bytes=len(f['frames']);table_bytes=544
        masks=FRAMES+0x3500;colors=masks+0x20
        b[masks:masks+16]=b''.join(word(0xffff^((1<<i)|(1<<(i+8)))) for i in range(8))
        values=[]
        for v in range(16):
            for i in range(8):values.extend([((v&1)<<i)|(((v>>1)&1)<<(i+8)),(((v>>2)&1)<<i)|(((v>>3)&1)<<(i+8))])
        b[colors:colors+512]=b''.join(word(x) for x in values)
    b[roster:roster+1200]=bytes(f['roster'])
    c=bytearray(isolated.SIG+bytes.fromhex('08 48 da 5a 8b'))
    labels={};fix=[];abs_fix=[]
    def e(s):c.extend(bytes.fromhex(s))
    def a(op,v):c.extend(bytes([op])+word(v))
    def l(op,v):c.extend(bytes([op])+long(v))
    def label(n):labels[n]=len(c)
    def br(op,n):
        if op!=0x80:c.extend([op^0x20,3])
        c.append(0x82);fix.append((len(c),n));c.extend(b'\0\0')
    def load(v):a(0xad,W+v)
    def store(v):a(0x8d,W+v)
    def cmp(v):a(0xc9,v)
    # Reject menus and non-player contexts *before* touching shared WRAM.
    l(0xaf,0x7e153a);cmp(0x80);br(0x90,'game_context');cmp(0x100);br(0xb0,'game_context')
    l(0xaf,0x7e1538);cmp(0x8000);br(0xb0,'original')
    label('game_context')
    for addr,val in ((0x7e0da0,62),(0x7e0ea0,4)):
        l(0xaf,addr);cmp(val);br(0xd0,'original')
    e('7b');a(0x29,255);br(0xd0,'original');e('7b');cmp(0x600);br(0x90,'original');cmp(0x1b00);br(0xb0,'original');cmp(0x1000);br(0xf0,'original')
    a(0xc0,QSTART);br(0x90,'original');a(0xc0,queue_end);br(0xb0,'original')
    a(0xe0,lo);br(0x90,'original');a(0xe0,hi+1);br(0xb0,'original')
    # Preserve native context, choose DB 7F for synchronous scratch.
    e('f4 7f 7f ab ab');e('98');store(QUEUE)
    e('8a 38');a(0xe9,lo);e('0a aa');l(0xbf,cpu(DESC));cmp(0xffff);br(0xf0,'original')
    e('aa')
    for offset,var in ((0,SOURCE),(2,BANKFRAME),(4,SIZE),(6,TOP),(8,BOTTOM),(10,MAPOFF),(12,FLIP)):
        l(0xbf,cpu(DESC+index_size+offset));store(var)
    # Validate source lengths *before* replacing the original native pointer.
    e('a7 44');a(0xcd,W+TOP);br(0xd0,'original')
    load(TOP);e('1a 1a a8 b7 44');a(0xcd,W+BOTTOM);br(0xd0,'original')
    e('a5 68');a(0x29,255);cmp(1);br(0x90,'original');cmp(11);br(0xb0,'original');e('aa 7b');cmp(0x1000);br(0xb0,'side2')
    l(0xbf,0x7e3f90);a(0x29,31);e('48');l(0xaf,0x7e0da0);br(0x80,'identity')
    label('side2');l(0xbf,0x7e3fa4);a(0x29,31);e('48');l(0xaf,0x7e0ea0)
    label('identity');e('0a');store(STYLE);e('0a 0a 18');a(0x6d,W+STYLE);e('18 63 01 aa 68')
    cmp(0);br(0xf0,'original');cmp(11);br(0xf0,'original');cmp(20);br(0xb0,'original')
    l(0xbf,cpu(roster));a(0x29,255);cmp(16);br(0x90,'original');cmp(32);br(0xb0,'original')
    # style offset = (id-16)*768, plus frame*32.
    e('38');a(0xe9,16);e('eb');store(STYLE);e('0a 18');a(0x6d,W+STYLE);store(STYLE)
    load(BANKFRAME);e('eb');a(0x29,255);e('0a 0a 0a 0a 0a 18');a(0x6d,W+STYLE);store(STYLE)
    if compose_mode=='rows':
        # 32-byte nibble frame offset -> 48-byte planar-row offset.
        load(STYLE);e('4a 18');a(0x6d,W+STYLE);store(STYLE)
    # Scan complete earlier queue records. Conservative: never re-use a
    # buffer referenced by any record before the currently building record.
    if not 0<=rotate_pool<len(POOL):raise ValueError('Invalid pool rotation')
    for i,stage in enumerate(POOL[rotate_pool:]+POOL[:rotate_pool]):
        a(0xa2,QSTART)
        label(f'scan{i}');a(0xec,W+QUEUE);br(0xf0,f'free{i}');br(0xb0,'original')
        l(0xbf,0x7e0000);cmp(0x7f80);br(0xd0,f'advance{i}')
        l(0xbf,0x7e0006);cmp(stage);br(0x90,f'advance{i}');cmp(stage+CAP);br(0x90,f'busy{i}')
        label(f'advance{i}');e('8a 18');a(0x69,10);e('aa');br(0x80,f'scan{i}')
        label(f'free{i}');a(0xa9,stage);store(STAGE);br(0x80,'chosen')
        label(f'busy{i}')
    br(0x80,'original')
    label('chosen')
    # All fallbacks precede the mutation. Copy from catalog bald source.
    if copy_mode=='mvn':
        # MVN requires an immediate bank, so dispatch to one small stub
        # per possible source bank. No self-modifying code or extra WRAM.
        load(BANKFRAME);a(0x29,255);e('38');a(0xe9,0x80);e('0a aa')
        load(SIZE);e('3a');a(0xac,W+STAGE)
        c.append(0xfc);abs_fix.append((len(c),'copy_table'));c.extend(b'\0\0')
    else:
        load(SOURCE);e('85 44');load(BANKFRAME);a(0x29,255);e('85 46')
        a(0xae,W+STAGE);a(0xa0,0)
        label('copy');e('b7 44');l(0x9f,0x7f0000);e('e8 e8 c8 c8');a(0xcc,W+SIZE);br(0xd0,'copy')
    if compose_mode=='rows':
        # Each five-byte run represents a contiguous set of destination
        # bits within one byte; source row and orientation are independent.
        a(0xae,W+MAPOFF);l(0xbf,cpu(MAPDATA));a(0x29,255);br(0xf0,'rows_done')
        store(14);e('e8')
        label('row')
        l(0xbf,cpu(MAPDATA));a(0x4d,W+FLIP);store(12)
        l(0xbf,cpu(MAPDATA)+2);store(0)
        l(0xbf,cpu(MAPDATA)+4);a(0x29,255);store(4);e('eb');a(0x0d,W+4);store(4)
        e('8a 18');a(0x69,5);store(MAPOFF)
        load(12);a(0x29,7);e('0a');store(2);e('0a 18');a(0x6d,W+2);e('18');a(0x6d,W+STYLE);e('aa')
        load(12);a(0x29,128);br(0xf0,'forward')
        for offset,var in ((0,6),(2,8),(4,10)):l(0xbf,cpu(FRAMES_REV)+offset);store(var)
        br(0x80,'shift_row')
        label('forward')
        for offset,var in ((0,6),(2,8),(4,10)):l(0xbf,cpu(FRAMES)+offset);store(var)
        label('shift_row');load(12);e('eb');a(0x29,0x87);br(0xf0,'mask_row')
        a(0x29,7);e('aa');load(12);br(0x30,'right_row')
        label('left_loop')
        for var in (6,8,10):a(0x0e,W+var)
        e('ca');br(0xd0,'left_loop');br(0x80,'mask_row')
        label('right_row')
        for var in (6,8,10):a(0x4e,W+var)
        e('ca');br(0xd0,'right_row')
        label('mask_row');load(6);a(0x2d,W+4);br(0xf0,'row_next');store(6)
        a(0x49,65535);store(4)
        load(8);a(0x2d,W+6);store(8);load(10);a(0x2d,W+6);store(10)
        load(0);e('18');a(0x6d,W+STAGE);e('aa')
        a(0xbd,0);a(0x2d,W+4);a(0x0d,W+8);a(0x9d,0)
        a(0xbd,16);a(0x2d,W+4);a(0x0d,W+10);a(0x9d,16)
        label('row_next');a(0xae,W+MAPOFF);a(0xce,W+14);br(0xd0,'row')
        label('rows_done')
    else:
        # Decode compact geometry using index in map-data bank.
        a(0xae,W+MAPOFF);l(0xbf,cpu(MAPDATA));a(0x29,255);cmp(255);br(0xf0,'raw')
        store(10);a(0xa9,65535);a(0xa0,0)
        label('clear');a(0x99,M);e('c8 c8');a(0xc0,128);br(0xd0,'clear')
        load(10);br(0xf0,'ready');a(0xae,W+MAPOFF);e('e8')
        label('run');l(0xbf,cpu(MAPDATA));store(12);a(0x29,255);e('0a a8')
        load(12);e('eb');a(0x29,63);e('1a');store(14)
        a(0xa9,1);store(16);load(12);br(0x10,'asc');a(0xa9,65535);store(16)
        label('asc');l(0xbf,cpu(MAPDATA)+2);e('e8 e8 e8 e8')
        label('runpixel');a(0x99,M);e('c8 c8 18');a(0x6d,W+16);a(0xce,W+14);br(0xd0,'runpixel')
        a(0xce,W+10);br(0xd0,'run');br(0x80,'ready')
        label('raw');e('e8');a(0xa0,0)
        label('rawpixel');l(0xbf,cpu(MAPDATA));a(0x99,M);e('e8 e8 c8 c8');a(0xc0,128);br(0xd0,'rawpixel')
        label('ready');a(0xa0,0)
        label('pixel');e('bb');a(0xbd,M);cmp(65535);br(0xf0,'next');store(0)
        e('98 4a');a(0x4d,W+FLIP);e('4a 08 18');a(0x6d,W+STYLE);e('aa 28')
        l(0xbf,cpu(FRAMES));br(0x90,'low');e('4a 4a 4a 4a')
        label('low');a(0x29,15);br(0xf0,'next');e('0a 0a 0a');store(2)
        load(0);a(0x29,7);e('0a aa');l(0xbf,cpu(masks));store(4)
        load(0);a(0x29,7);a(0x0d,W+2);e('0a 0a aa');l(0xbf,cpu(colors));store(6);l(0xbf,cpu(colors)+2);store(8)
        load(0);e('4a 4a 4a 18');a(0x6d,W+STAGE);e('aa')
        a(0xbd,0);a(0x2d,W+4);a(0x0d,W+6);a(0x9d,0)
        a(0xbd,16);a(0x2d,W+4);a(0x0d,W+8);a(0x9d,16)
        label('next');e('c8 c8');a(0xc0,128);br(0xd0,'pixel')
    e('ab 7a fa 68 28');l(0xaf,0x7f0000+W+STAGE);e('85 44 1a 1a 99 06 00');a(0xa9,0x7f);e('85 46 6b')
    label('original');e('ab 7a fa 68 28 6b')
    if copy_mode=='mvn':
        label('copy_table')
        for bank in range(0x80,0xc0):
            abs_fix.append((len(c),f'copy_{bank:02x}'));c.extend(b'\0\0')
        for bank in range(0x80,0xc0):
            label(f'copy_{bank:02x}');a(0xae,W+SOURCE);c.extend([0x54,0x7f,bank,0x60])
    for at,n in abs_fix:c[at:at+2]=word((cpu(CODE)&65535)+labels[n])
    for at,n in fix:c[at:at+2]=word((labels[n]-at-2)&65535)
    if len(c)>0x8000:raise ValueError('Code overflow')
    b[CODE:CODE+len(c)]=c;b[isolated.SITE:isolated.SITE+5]=b'\x22'+long(cpu(CODE))+b'\xea'
    return bytes(b),dict(code=len(c),descriptors=len(descs),maps=len(maps),frames=frame_bytes,lookup_tables=table_bytes,roster=1200,staging=CAP*len(POOL),scratch=192)

def reference(rom,f,d,style):
    body=bytearray(rom[d['source']:d['source']+d['top']+d['bottom']+4])
    frame=(style-16)*768+d['frame']*32
    flip=(7 if d['flip']&64 else 0)|(56 if d['flip']&128 else 0)
    for i,dst in enumerate(isolated.decode_map(f['maps'][d['mapId']])):
        j=i^flip;v=(f['frames'][frame+j//2]>>((j%2)*4))&15
        if dst==65535 or not v:continue
        byte,bit=dst>>3,1<<(dst&7)
        for p,o in enumerate((0,1,16,17)):body[byte+o]=(body[byte+o]&~bit)|(bit if v>>p&1 else 0)
    return bytes(body)

def reference_rows(rom,f,d,style,packed,orientations):
    """Host parity model of the faster runtime row format."""
    body=bytearray(rom[d['source']:d['source']+d['top']+d['bottom']+4])
    frame=((style-16)*24+d['frame'])*48
    flip=(128 if d['flip']&64 else 0)|(7 if d['flip']&128 else 0)
    for at in range(1,len(packed),5):
        row,shift,lo,hi,mask=packed[at:at+5]
        row^=flip;dest=lo|hi<<8;mask|=mask<<8
        offset=frame+(row&7)*6;data=orientations[int(bool(row&128))]
        words=[int.from_bytes(data[offset+j:offset+j+2],'little') for j in (0,2,4)]
        count=shift&7
        words=[(v>>count if shift&128 else v<<count)&65535 for v in words]
        effective=words[0]&mask
        for j,value in ((0,words[1]),(16,words[2])):
            old=int.from_bytes(body[dest+j:dest+j+2],'little')
            body[dest+j:dest+j+2]=word((old&~effective)|(value&effective))
    return bytes(body)

def verify_row_catalog(rom,f):
    maps=[row_runs(part) for part in f['maps']]
    orientations=[plane_rows(f['frames'],reverse) for reverse in (False,True)]
    total=0
    for d in f['descriptors']:
        for style in range(16,32):
            if reference(rom,f,d,style)!=reference_rows(rom,f,d,style,maps[d['mapId']],orientations):
                raise ValueError(f"Row parity failed for {d['id']:04x} style {style}")
            total+=1
    return total

WRITE=re.compile(r'^WRITE ([0-9a-f]+) 7e([0-9a-f]+) ([0-9a-f]+) 2 D=([0-9a-f]+) X=([0-9a-f]+) Y=([0-9a-f]+)',re.I)

def run(rom,f,core,frames,alternate_kits=False,movement=False,queue_end=QEND):
    m=isolated.load_probe();e=m.Emulator(core,rom)
    descriptors={d['id']:d for d in f['descriptors']};counts=Counter();errors=Counter()
    seen_actors=set();seen_poses=set();seen_styles=set();used_slots=set()
    records={};pending=[];foreign=Counter();header_reads=Counter();timings=defaultdict(list);fallback_slots=Counter()
    def parse(lines,check):
        transfers=[]
        for line in lines:
            if line.startswith('HTIME '):
                _,actor,desc,y,acc,clocks=line.split()
                if check and int(acc,16)&255==0x7f:
                    elapsed=int(clocks)
                    if not 0<elapsed<1000000:errors['bad_timing_sample']+=1
                    else:timings[(int(actor,16),int(desc,16))].append(elapsed)
                continue
            if line.startswith('HREAD ') or re.match(r'^WRITE [0-9a-f]+ 7f',line,re.I):
                fields=line.split();pc,addr=int(fields[1],16),int(fields[2],16)
                if cpu(CODE)<=pc<cpu(CODE)+0x1000:counts['composer_scratch_accesses']+=1
                elif fields[0]=='HREAD' and pc in (0x84e718,0x84e756):
                    header_reads[hex(pc)]+=1
                else:
                    foreign[(('live' if check else 'warmup'),fields[0],hex(pc))]+=1
                    if any(z['stage']<=(addr&65535)<z['stage']+CAP for z in pending):
                        errors['foreign_access_pending']+=1
                continue
            q=WRITE.match(line)
            if q:
                pc,addr,val,actor,desc,y=(int(v,16) for v in q.groups())
                if pc==0x84e716 and check and actor in m.LINE_PAGES and desc in descriptors:
                    counts['eligible_first_records']+=1
                    counts['max_first_queue']=max(counts['max_first_queue'],y)
                    if val!=0x7f80:
                        counts['native_fallback_first_records']+=1
                        fallback_slots[hex(y)]+=1
                        if y>=queue_end:counts['fallback_queue_limit']+=1
                if not QSTART<=y<queue_end+10 or not y<=addr<y+10:continue
                if addr==y+6:
                    # First and second source pointers; the hook rewrites the first.
                    records.setdefault(y,{})['ptr']=val
                elif pc in (0x84e716,0x84e754):
                    rec=records.setdefault(y,{});rec.update(bank=val,actor=actor,desc=desc if pc==0x84e716 else desc-3,half=int(pc==0x84e754))
                elif pc in (0x84e71b,0x84e759):records.setdefault(y,{})['size']=val
                elif pc in (0x84e726,0x84e762):records.setdefault(y,{})['dest']=val
                elif pc in (0x84e72c,0x84e768):
                    r=records.pop(y,{})
                    if r.get('bank')!=0x7f80:continue
                    ptr=r.get('ptr',0);stage=next((p for p in POOL if p<=ptr<p+CAP),None)
                    if stage is None:continue
                    if not all(k in r for k in ('size','dest','desc','actor','half')):
                        errors['incomplete_record']+=1;continue
                    d=descriptors.get(r['desc'])
                    if d is None:errors['unknown_pose']+=1;continue
                    side,roster=m.actor_identity(e,r['actor']);team=e.read(0xea0 if side else 0xda0)//2
                    style=f['roster'][team*20+roster]
                    if not 16<=style<32:errors['unknown_style']+=1;continue
                    off=ptr-stage
                    if (off,r['size'])!=((d['top']+4,d['bottom']) if r['half'] else (2,d['top'])):
                        errors['geometry']+=1;continue
                    if not r['half'] and any(z['stage']==stage for z in pending):errors['reuse_before_dma']+=1
                    r.update(stage=stage,style=style,expected=reference(rom,f,d,style)[off:off+r['size']])
                    pending.append(r);counts['max_pending_parts']=max(counts['max_pending_parts'],len(pending));used_slots.add(stage)
                    counts['staged_parts']+=1
                continue
            q=isolated.ASSET.match(line)
            if q:
                bank,src,dest,n=(int(v,16) for v in q.groups());hit=None
                if bank==0x7f and any(p<=src<p+CAP for p in POOL):
                    k=next((i for i,z in enumerate(pending) if (z['ptr'],z['dest'],z['size'])==(src,dest,n)),None)
                    if k is None:
                        errors['unmatched_dma']+=1
                        print('UNMATCHED',line,'pending',[(hex(z['ptr']),hex(z['dest']),z['size']) for z in pending],file=sys.stderr)
                    else:hit=pending.pop(k)
                transfers.append((dest,n,hit))
        if check:
            vram=C.string_at(e.lib.retro_get_memory_data(3),65536)
            for i,(dest,n,hit) in enumerate(transfers):
                if not hit:continue
                lo,hi=dest*2,dest*2+n
                if any(lo<d*2+s and d*2<hi for d,s,_ in transfers[i+1:]):
                    counts['overwritten_parts']+=1;continue
                if vram[lo:hi]!=hit['expected']:errors['vram_mismatch']+=1
                else:
                    counts['parts_exact']+=1;counts['bytes_exact']+=n
                    seen_actors.add(hit['actor']);seen_poses.add(hit['desc']);seen_styles.add(hit['style'])
        else:counts['warmup_consumed']+=sum(z is not None for _,_,z in transfers)
    def capture(action,check):
        with tempfile.TemporaryFile() as log:
            fd=os.dup(2)
            try:
                os.dup2(log.fileno(),2);e.lib.retro_trace_obj_assets(1);e.lib.retro_camera_trace(1);action()
            finally:
                e.lib.retro_camera_trace(0);e.lib.retro_trace_obj_assets(0);os.dup2(fd,2);os.close(fd)
            log.seek(0);parse((x.decode('ascii',errors='replace').rstrip() for x in log),check)
    try:
        capture(lambda:m.enter(e,flip=alternate_kits),False)
        start=e.read(m.MATCH_CLOCK)
        for i in range(frames):
            if movement:
                button=('right','a','down','y','left','b','up','x')[(i//30)%8]
                if e.read(0xba)==5:button='start' if i%30<2 else None
                elif button not in ('right','left','up','down') and i%30>=2:button=None
            else:button=m.gameplay_button(e,i//30) if i%30<2 else None
            capture(lambda:e.frames(1,button),True)
        samples=[v for vs in timings.values() for v in vs]
        timing=dict(samples=len(samples),median_master_clocks=median(samples) if samples else None,
                    mean_master_clocks=round(sum(samples)/len(samples),1) if samples else None,
                    max_master_clocks=max(samples,default=None),
                    groups=[dict(actor=hex(a),pose=hex(d),samples=len(v),median=median(v)) for (a,d),v in sorted(timings.items())])
        return dict(counts=dict(counts),errors=dict(errors),timing=timing,fallback_slots=dict(fallback_slots),foreign_cpu_accesses=[dict(phase=k[0],operation=k[1],pc=k[2],count=n) for k,n in foreign.most_common()],native_header_reads=dict(header_reads),actors=[hex(a) for a in sorted(seen_actors)],poses=len(seen_poses),styles=sorted(seen_styles),slots=[hex(p) for p in sorted(used_slots)],pending=len(pending),clock_start=start,clock_end=e.read(m.MATCH_CLOCK),end_state=e.state())
    finally:e.close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--fixture',required=True);p.add_argument('--core',required=True);p.add_argument('--frames',type=int,default=900);p.add_argument('--baseline',action='store_true');p.add_argument('--alternate-kits',action='store_true');p.add_argument('--rotate-pool',type=int,default=0);p.add_argument('--movement',action='store_true');p.add_argument('--require-scratch-audit',action='store_true');p.add_argument('--copy-mode',choices=['word','mvn'],default='word');p.add_argument('--compose-mode',choices=['pixels','rows'],default='pixels');p.add_argument('--queue-records',type=int,default=8);p.add_argument('--require-timing',action='store_true');p.add_argument('--verify-row-catalog',action='store_true');args=p.parse_args()
    if args.frames<1:p.error('frames must be positive')
    f=json.loads(Path(args.fixture).read_text());original=sys.stdin.buffer.read()
    if args.verify_row_catalog:
        print(json.dumps(dict(row_catalog_comparisons=verify_row_catalog(original,f))));sys.exit(0)
    queue_end=QSTART+args.queue_records*10
    rom,budget=build(original,f,args.rotate_pool,args.copy_mode,queue_end,args.compose_mode)
    result=run(original if args.baseline else rom,f,args.core,args.frames,args.alternate_kits,args.movement,queue_end)
    print(json.dumps(dict(experimental=True,production_ready=False,baseline=args.baseline,alternate_kits=args.alternate_kits,rotate_pool=args.rotate_pool,movement=args.movement,copy_mode=args.copy_mode,compose_mode=args.compose_mode,queue_records=args.queue_records,budget=budget,result=result),indent=2))
    if args.require_timing and not result['timing']['samples']:sys.exit('Timing instrumentation not observed')
    if args.require_scratch_audit and not (result['foreign_cpu_accesses'] or result['counts'].get('composer_scratch_accesses')):sys.exit('Scratch read/write instrumentation not observed')
    if result['errors'] or (not args.baseline and not result['counts'].get('parts_exact')):sys.exit(1)
