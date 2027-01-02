"""Snes9x regression test for the American event writer, using an in-memory reset fixture."""
import csv, os, struct
from pathlib import Path

def u16(b,i):
    return struct.unpack_from('<H',b,i)[0]

def fixture(rom):
    data=bytearray(rom)
    assert len(data)==0x400000 and data[0x3549f]==0x22
    data[0x7fd6]=2
    data[0x7fd8]=3
    code=bytearray.fromhex('18 fb c2 30 a2 ff 1f 9a a2 2e 00 9e a0 14 ca ca 10 f9')
    for j,addr in enumerate((0x19d0,0x488,0x3a,0x17b2,0x12f6,0x1e56,0x17c4,0x19d2,0x78,0x17a2,0x16d2,0x16e8,0x17c0,0x17a6,0xda2,0xea2)):
        code+=struct.pack('<BHB BH',0xaf,j*2,0x70,0x8d,addr)
    code+=bytes.fromhex('af 36 00 70 8d 4c 1e')
    for j in range(8):
        code+=struct.pack('<BHB BHB',0xaf,32+j*2,0x70,0x8f,0x3fe6+j*2,0x7e)
    code+=bytes.fromhex('9c ba 00 9c bc 00 9c c0 00 9c a8 00 9c 5c 1e af 30 00 70 c9 ff ff f0 06 22 7e d4 86 80 04')
    code+=data[0x35186:0x3518a]
    code+=bytes.fromhex('ad a2 17 8f 32 00 70 a2 2e 00 bd a0 14 9f 40 00 70 ca ca 10 f5 a9 34 12 8f 34 00 70 80 fe')
    # The full editor uses part of the old reset fixture's scratch area.
    start=data.find(b'\xff'*len(code),0x7828,0x7fc0)
    assert start>=0, 'No free reset fixture slot'
    data[start:start+len(code)]=code
    struct.pack_into('<H',data,0x7ffc,0x8000+start)
    return bytes(data)

def exercise(dll,c,rom):
    save=(c.c_ubyte*8192).from_address(dll.retro_get_memory_data(0))
    ids=list(map(int,os.environ['FE_EXTRAS'].split(',')))
    records={u16(rom,0x92a2+i)&1023:i for i in range(3,0xe7,3)}
    narration=os.environ.get('FE_COMMENTS_ONLY')!='1'
    count=0
    def run(event,flags=0,kind=0,frame=0,toggle=0,gate=0,mute=0,lock=0,keeper=0,angle=0,length=0,remaining=0x500,elapsed=0,told=0,busy=0,prev=-1,weather=1):
        nonlocal count
        dll.retro_reset()
        save[:112]=bytes(112)
        struct.pack_into('<16H',save,0,flags,kind,frame,toggle,gate,mute,lock,keeper,angle,length,remaining,elapsed,told,busy,0,0)
        struct.pack_into('<8h',save,32,*([prev]*8))
        struct.pack_into('<H',save,48,records[event] if event else 65535)
        struct.pack_into('<H',save,54,weather)
        dll.retro_run()
        assert u16(save,52)==0x1234,(event,flags)
        n=u16(save,50)
        assert n<=48 and n%2==0
        q=[u16(save,i) for i in range(64,64+n,2)]
        if event and not mute and not lock:assert q[min(length//2,23)]==records[event],(event,q)
        count+=1
        return [ids[(x-256)//3] for x in q if x>=256]
    for event in range(1,75):
        run(event)
        assert not run(event,mute=1)
        assert not run(event,lock=1)
        assert not run(event,length=48)
    for weather,lines in enumerate((([540,97],[86]),([559,49],[559,556]),([86],[62]))):
        for frame,line in enumerate(lines):
            assert run(39,weather=weather,frame=frame)==([467,469,570] if narration else [570])+line
    # Card responses depend on the tackle flag (yellow) or the frame (red).
    for f in range(16):
        assert run(41,keeper=0,frame=f)==[52]
        assert run(41,keeper=0x800,frame=f)==[540,64]
        assert run(42,frame=f)==([545] if f<8 else [103])
    for i in range(8):
        for f in range(4):
            for a in range(4):
                got=run(10,keeper=i<<12,frame=f,angle=a)
                assert got==([] if not i or f&1 else [1 if f==0 else 13,67 if i&2 else [99,558,115,99][a]]),got
    for i in range(128):
        for f in (0,1):
            flags=i<<9
            got=run(70,flags,frame=f)
            answer=[72] if flags&0x8000 else ([555] if flags&0x800 and not f else [73]) if flags&0x4800 else [102] if flags&0x2000 else [90] if flags&0x1000 else [59] if flags&0x400 and f else [102,105]
            assert got==([248,260] if flags&512 else [373,259])+answer,(flags,f,got)
    with (Path(__file__).resolve().parents[1]/'docs/fe-gols.csv').open() as file:
        for row in csv.DictReader(file):
            g=(int(row['contador_7e'],16)-0x3fe6)//2
            flags=[0,0x8000,0,0x4000,0x2000,0x1000,0x800,0x400][g]
            actual=run(70,flags,2 if g==2 else 0,0 if g==6 else 1,prev=int(row['indice'])-1)
            assert actual[2:]==list(map(int,row['ids'].split())),(row,actual)
    for i in range(1,6):
        assert run(0,elapsed=i<<8)==([447+i] if narration else [])+([323,565,556] if i==2 else [])
        assert run(0,elapsed=i<<8,told=0xffff)==[]
    assert run(0,remaining=0x100)==([383] if narration else [])
    assert run(0,remaining=0x100,busy=1)==[]
    print(count,'US event tests passed')
