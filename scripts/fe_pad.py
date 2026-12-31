import os,sys,ctypes as c,struct,zlib
from pathlib import Path
if len(sys.argv)<3 or sys.argv[1] not in ('jp','usa'):
    raise SystemExit('fe_pad.py jp|usa [pad|names|match|control|sequ?ncia de bot?es]')
jp=sys.argv[1]=='jp'
root=Path(os.environ.get('FE_ROMS',r'C:\EMULADORES\Super Nintendo\JOGOS'))
rom=next(root.glob('Jikkyou*Fighting*.sfc' if jp else '*Deluxe (USA).sfc')).read_bytes()
assert zlib.crc32(rom)==(0xe7559d73 if jp else 0xa20e602)
dll=c.CDLL(str(os.environ.get('FE_CORE',Path.home()/'AppData/Local/Temp'/'fe-core/snes9x_libretro.dll')))
P,U=c.c_void_p,c.c_uint
refs=[]
def cb(name,types,f):
    refs.append(c.CFUNCTYPE(*types)(f))
    getattr(dll,'retro_set_'+name)(refs[-1])
def env(cmd,p):
    return cmd==10 and c.c_int.from_address(p).value==2
def video(p,w,h,s):
    global screen
    if p:screen=(c.string_at(p,s*h),w,h,s)
key=0
cb('environment',(c.c_bool,U,P),env)
cb('video_refresh',(None,P,U,U,c.c_size_t),video)
cb('audio_sample',(None,c.c_short,c.c_short),lambda *x:None)
cb('audio_sample_batch',(c.c_size_t,P,c.c_size_t),lambda p,n:n)
cb('input_poll',(None,),lambda:None)
cb('input_state',(c.c_short,U,U,U,U),lambda p,d,i,k:int(p==0 and key>>k&1))
dll.retro_init()
buf=c.create_string_buffer(rom)
game=(P*4)(None,c.addressof(buf),len(rom),None)
assert dll.retro_load_game(game)
dll.retro_get_memory_data.restype=P
ram=(c.c_ubyte*131072).from_address(dll.retro_get_memory_data(2))
def snap():
    data,w,h,s=screen
    def chunk(t,x):return struct.pack('>I',len(x))+t+x+struct.pack('>I',zlib.crc32(t+x))
    raw=bytearray()
    for y in range(h):
        raw.append(0)
        for v, in struct.iter_unpack('<H',data[y*s:y*s+w*2]):
            raw.extend((v>>11<<3,(v>>5&63)*4,(v&31)*8))
    Path('../'+sys.argv[1]+'.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))
last=None
tick=0
shots=[]
def capture():
    shots.append(screen)
intro='220 S 60 S 60 S 60 S 75 '
menu=intro+'A 60 '*(8 if jp else 9)
game_start=menu+'S 90 A 70 90 A 60 A 60 A 60 S 90 150 '
cases={'pad':menu+'u u A 60 d _ sL _ sR _ sX',
       'cpu':intro+'A 60 A 60 A 60 u '+'A 60 '*7+'S 90 A 60 S 90 19100',
       'names':intro+'A 60 r u A 60 d d d d d A 60 A 60 A 60 _ d A _ A _ R',
       'match':game_start+'B 100 A 90 Y 100 600 1200',
       'control':game_start+'500'}
case=sys.argv[2]
cases['nameprobe']=cases['names'].split(' _')[0]+' _ d A A A u A 50 B 50 _ A 50 _ A 50 _ A 50'
cases['reload']=cases['names'].split(' _')[0]
if case in ('nameprobe','reload'):
    assert dll.retro_get_memory_size(0)==8192
    save=(c.c_ubyte*8192).from_address(dll.retro_get_memory_data(0))
    if case=='reload':
        data=sys.stdin.buffer.read()
        assert len(data)==8192
        save[:]=data
    old=bytes(save)
qprev=None
if case in cases and case!='pad' and not jp:
    raise SystemExit('Roteiro exclusivo da vers?o japonesa')
for token in cases.get(case,' '.join(sys.argv[2:])).split():
    if token=='_':
        capture()
        continue
    if token.isdigit():key=0;n=int(token)
    else:key=sum(1<<'BYsSudlrAXLR'.index(k) for k in token);n=4
    prev=bytes(ram)
    for frame in range(n+12):
        if frame==n:key=0
        dll.retro_run()
        tick+=1
        state=tuple(struct.unpack_from('<H',ram,k)[0] for k in (0x1d08,0x1d2e,0x14a0,0x1900))
        if state!=last and 0<state[0]<=574 and (not last or state[0]!=last[0]):
            print(tick,token,state)
        last=state
        if case=='cpu' and tick>1500:
            if tick in (8431,12062,12515,17018):
                flags=[hex(struct.unpack_from('<H',ram,k)[0]) for k in (0x488,0x19d0,0x17b2,0x3a)]
                print('flags',tick,*flags)
            if tick in (12515,17018):
                expected=59 if tick==12515 else 90
                slot=0x3ff4 if expected==59 else 0x3ff0
                assert bytes(ram[slot:slot+2])==bytes(2)
            size=struct.unpack_from('<H',ram,0x17a2)[0]
            if 0<size<=48 and size%2==0:
                q=struct.unpack_from('<%dH'%(size//2),ram,0x14a0)
                if q!=qprev:
                    ids=[struct.unpack_from('<H',rom,0x9264+k)[0]&1023 for k in q if k<=1710]
                    if tick in (12515,17018):
                        assert ids[-6:]==[373,0,259,0,expected,0]
                    print('Q',tick,ids,bytes(ram[0x3fe6:0x3ff6]).hex(),bytes(ram[0x17c0:0x17c6]).hex())
                qprev=q
    if case=='nameprobe' and old!=bytes(save):
        dif=[i for i in range(8192) if old[i]!=save[i]]
        print(tick,token,len(dif),hex(dif[0]),hex(dif[-1]),bytes(save[dif[0]:dif[0]+20]).hex())
        old=bytes(save)
    if case=='pad' and token in ('sL','sR','sX'):
        field,change={'sL':(6,16),'sR':(6,1),'sX':(4,16)}[token]
        record=bytearray(prev[0x3e0a:0x3e11])
        record[field]=record[field]^16 if token=='sL' else record[field]+change
        assert bytes(ram[0x3e0a:0x3e11])==record,token
    if token.startswith('s'):
        print(token,bytes(ram[0x3e0a:0x3e11]).hex())
if case in ('reload','nameprobe'):
    print(case,bytes(save[0x148:0x158]).hex(),bytes(save[0xdc0:0xdd0]).hex())
    assert bytes(save[0x100:0x102])==bytes.fromhex('4801')
    if case=='nameprobe':
        import subprocess
        subprocess.run([sys.executable,__file__,'jp','reload'],input=bytes(save),check=True)
        sys.exit()
    changes=[hex(i) for i in range(len(data)) if save[i]!=data[i]]
    print('boot changes',len(changes),changes[:12])
    assert bytes(save[0x100:0xde0])==data[0x100:0xde0]
    from fe_records import read_names
    origin,start,names=read_names(rom,save,0)
    assert (origin,start)==('SRAM',0x148)
    assert names[0]==bytes.fromhex('0303032a19000000')
    assert b''.join(names[1:])==rom[0x387bb:0x38853]
    assert read_names(rom,save,1)[:2]==('ROM',0x38853)
capture()
if len(shots)>1:
    _,w,h,s=shots[-1]
    screen=(b''.join(t[0] for t in shots),w,h*len(shots),s)
snap()
