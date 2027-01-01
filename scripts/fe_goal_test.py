"""Execute the unmodified $86:EB16 routine with synthetic inputs at reset."""
import csv
import struct
from pathlib import Path
from fe_records import goal_routes, word

def fixture(rom,clock=False,save_event=False):
    data=bytearray(rom)
    code=bytearray.fromhex('18 fb c2 30 a2 ff 1f 9a')
    # Emulation starts with DB=0. Assign the inputs through the WRAM mirror.
    inputs=(0x19d0,0x488,0x3a,0x17b2,0x12f6,0x1e56,0x17c4)
    if clock:
        inputs=(0x16d2,0x16e8,0xa8,0x13c0,0x17c0,0x17c2,0x1cb6,0xc0,0x86,0x1e56,0x17c4)
    if save_event:
        inputs=(0x19d2,0x3a,0x78,0x1e56,0x17c4)
    for j,addr in enumerate(inputs):
        code+=struct.pack('<BHB BH',0xaf,2*j,0x70,0x8d,addr)
    code+=bytes.fromhex('9c a2 17')
    for j in range(8):
        code+=struct.pack('<BHB BHB',0xaf,16+2*j,0x70,0x8f,0x3fe6+2*j,0x7e)
    if save_event:
        assert data[0x36767:0x3676a]==bytes.fromhex('a9 c1 02')
        code+=bytes.fromhex('f4 81 81 ab ab 22 67 e7 86')
    elif clock:
        assert data[0x37f98:0x37f9f]==bytes([255])*7
        data[0x37f98:0x37f9f]=bytes.fromhex('20 56 e5 20 b7 e5 6b')
        code+=bytes.fromhex('f4 81 81 ab ab 22 98 ff 86')
    else:
        code+=bytes.fromhex('22 16 eb 86')
    for j,addr in enumerate((0x17a2,0x19d2,0x78) if save_event else (0x17a2,0x17c0,0x17c2) if clock else (0x17a2,0x17b2,0x19d0)):
        code+=struct.pack('<BH BHB',0xad,addr,0x8f,32+2*j,0x70)
    # Copy the complete 24-word queue, then wait instead of entering the game.
    code+=bytes.fromhex('a2 2e 00 bd a0 14 9f 40 00 70 ca ca 10 f5 a9 34 12 8f 26 00 70 80 fe')
    assert data[0x7bb1:0x7bb1+len(code)]==bytes([255])*len(code)
    data[0x7bb1:0x7bb1+len(code)]=code
    data[0x7ffc:0x7ffe]=bytes.fromhex('b1 fb')
    return bytes(data)

def exercise(dll,c,rom):
    ram=(c.c_ubyte*8192).from_address(dll.retro_get_memory_data(0))
    rows=[]
    def run(flags,kind=0,parity=1,toggle=0,gate=0,mute=0,lock=0,prev=-1):
        dll.retro_reset()
        ram[:112]=bytes(112)
        struct.pack_into('<7H',ram,0,flags,kind,parity,toggle,gate,mute,lock)
        struct.pack_into('<8h',ram,16,*([prev]*8))
        dll.retro_run()
        assert word(ram,38)==0x1234
        n=word(ram,32)
        assert n<=48 and n%2==0
        offsets=[word(ram,i) for i in range(64,64+n,2)]
        ids=[word(rom,0x9264+k)&1023 for k in offsets]
        rows.append([hex(flags),kind,parity,hex(toggle),gate,mute,lock,prev,hex(word(ram,34)),hex(word(ram,36)),' '.join(map(str,ids))])
        return [i for i in ids if i]
    for counter,index,pc,ids,complete in goal_routes(rom):
        group=(int(counter,16)-0x3fe6)//2
        flag=[0,0x8000,0,0x4000,0x2000,0x1000,0x800,0x400][group]
        got=run(flag,2 if group==2 else 0,0 if group==6 else 1,prev=index-1)
        assert complete and got[-len(ids.split()):]==list(map(int,ids.split())),(counter,index,got,ids)
    for k in range(128):
        for parity in (0,1):
            flags=k<<9
            if flags&0x8000:
                answer=[72]
            elif flags&0x4800:
                answer=[555] if flags&0x800 and not parity else [73]
            elif flags&0x2000:
                answer=[102]
            elif flags&0x1000:
                answer=[90]
            elif flags&0x400 and parity:
                answer=[59]
            else:
                answer=[102,105]
            question=[248,260] if flags&0x200 else [373,259]
            assert run(flags,parity=parity)==question+answer,(flags,parity)
            assert rows[-1][9]=='0x0'
    for bit in range(1,8):
        assert run([0,0x8000,0,0x4000,0x2000,0x1000,0x800,0x400][bit],
            2 if bit==2 else 0,0 if bit==6 else 1,toggle=1<<bit)[-2:]==[102,105]
    for arg in ('gate','mute','lock'):
        assert not run(0x400,**{arg:2})
    with (Path(__file__).resolve().parents[1]/'docs/fe-goal-tests.csv').open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow('19d0 0488 003a 17b2 12f6 1e56 17c4 previous next17b2 next19d0 queue'.split())
        w.writerows(rows)
    print(len(rows),'tests')

def clock_tests(dll,c,rom):
    ram=(c.c_ubyte*8192).from_address(dll.retro_get_memory_data(0))
    rows=[]
    def run(remaining,elapsed,position=0x400,already=0,delay=0,paused=0):
        dll.retro_reset()
        ram[:112]=bytes(112)
        struct.pack_into('<11H',ram,0,remaining,elapsed,0,position,already,0,delay,paused,0,0,0)
        dll.retro_run()
        assert word(ram,38)==0x1234
        n=word(ram,32)
        ids=[word(rom,0x9264+word(ram,64+i))&1023 for i in range(0,n,2)]
        rows.append([remaining,elapsed,position,already,delay,paused,word(ram,34),word(ram,36),' '.join(map(str,ids))])
        return [i for i in ids if i]
    for i in range(1,6):
        assert run(0x300,i*256)==[447+i],rows[-1]
        assert not run(0x300,i*256,already=1<<i)
    assert run(0x100,0x400)==[383],rows[-1]
    for x in (0x35f,0x660):
        assert not run(0x300,0x100,x)
    for x in (0x360,0x65f):
        assert run(0x300,0x100,x)==[448]
    assert not run(0x300,0x100,delay=2)
    assert not run(0x300,0x100,paused=1)
    with (Path(__file__).resolve().parents[1]/'docs/fe-tempo.csv').open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow('16d2 16e8 13c0 17c0 1cb6 00c0 next17c0 next17c2 queue'.split())
        w.writerows(rows)
    print(len(rows),'tests')

def save_tests(dll,c,rom):
    """Keeper save after the two queue preparation calls, not battery saves."""
    ram=(c.c_ubyte*8192).from_address(dll.retro_get_memory_data(0))
    rows=[]
    for flag in range(8):
        for timer in range(4):
            for selector in range(4):
                dll.retro_reset()
                ram[:112]=bytes(112)
                struct.pack_into('<3H',ram,0,flag<<12|0x88,timer,selector)
                dll.retro_run()
                assert word(ram,38)==0x1234
                ids=[word(rom,0x9264+word(ram,64+i))&1023 for i in range(0,word(ram,32),2)]
                expected=[366,435,0]
                if flag and not timer%2:
                    question=word(rom,0x9264+(0x174 if timer==2 else 0x117))
                    answer=67 if flag&2 else [99,558,115,99][selector]
                    expected.extend([question,0,answer,0])
                assert ids==expected,(flag,timer,selector,ids,expected)
                assert word(ram,34)==(0x88 | (flag<<12 if timer%2 else 0)), (flag,timer,word(ram,34))
                rows.append([hex(flag<<12|0x88),timer,selector,' '.join(map(str,ids)),hex(word(ram,34))])
    with (Path(__file__).resolve().parents[1]/'docs/fe-defesas.csv').open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow(['19d2','003a','0078','fila','saida_19d2'])
        w.writerows(rows)
    print(len(rows),'tests')
