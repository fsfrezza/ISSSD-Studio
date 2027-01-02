import os,sys,ctypes as c,struct,zlib
from pathlib import Path
if len(sys.argv)<3 or sys.argv[1] not in ('jp','usa'):
    raise SystemExit('fe_pad.py jp|usa [pad|names|match|control|tracegoals|store|verify|tokens]')
jp=sys.argv[1]=='jp'
root=Path(os.environ.get('FE_ROMS',r'C:\EMULADORES\Super Nintendo\JOGOS'))
rom=next(root.glob('Jikkyou*Fighting*.sfc' if jp else '*Deluxe (USA).sfc')).read_bytes()
assert zlib.crc32(rom)==(0xe7559d73 if jp else 0xa20e602)
# Only the disposable emulation buffer is instrumented. Never write a ROM.
case=sys.argv[2]
if case in ('goals','clocktest','savecall'):
    import fe_goal_test
    assert jp
    rom=fe_goal_test.fixture(rom,case=="clocktest",case=="savecall")
if case in ('store','verify'):
    assert not jp
    width=int(sys.argv[3])
    assert width in (10,12)
    packed=sys.argv[4:]==['packed']
    assert not packed or width==12
    size=8192 if width==10 or packed else 16384
    length=7560 if packed else 720*width
    expected=sys.stdin.buffer.read(length)
    assert len(expected)==length
    image=bytearray(rom)
    image[0x7fd6]=2
    image[0x7fd8]=size.bit_length()-11
    # Temporary boot test. Copy a host fixture from WRAM or compare a reloaded
    # save against it. Return to the original reset entry in emulation mode.
    assert image[0x7ffc:0x7ffe]==bytes.fromhex('90 ff')
    code=bytearray.fromhex('18 fb c2 30 a2 00 00')
    loop=len(code)
    code+=bytes.fromhex('bf 00 40 7f')
    code+=bytes.fromhex('9f 00 01 70' if case=='store' else 'df 00 01 70 d0 11')
    code+=bytes.fromhex('e8 e8 e0')+struct.pack('<H',len(expected))
    code+=bytes([0xd0,(loop-len(code)-2)&255])
    code+=bytes.fromhex('a9 5a a5 8f 00 00 70 80 08 ea a9 00 00 8f 00 00 70')
    code+=bytes.fromhex('38 fb 4c 90 ff')
    assert image[0x7828:0x7828+len(code)]==b'\xff'*len(code)
    image[0x7828:0x7828+len(code)]=code
    image[0x7ffc:0x7ffe]=bytes.fromhex('28 f8')
    rom=bytes(image)
if case=='tracegoals':
    assert jp and rom[0x36b1e:0x36b21]==bytes.fromhex('202eeb')
    image=bytearray(rom)
    image[0x7fd8]=4
    # Enter before the question, preserve A/P and tail-call the original JSR target.
    hook=bytearray.fromhex('08 48')
    for j,addr in enumerate((0x19d0,0x0488,0x003a,0x17b2,0x12f6)):
        hook+=struct.pack('<BHBHB',0xad,addr,0x8f,0x2000+2*j,0x70)
    hook+=bytes.fromhex('68 28 4c 2e eb')
    assert image[0x37f98:0x37f98+len(hook)]==b'\xff'*len(hook)
    image[0x37f98:0x37f98+len(hook)]=hook
    image[0x36b1e:0x36b21]=bytes.fromhex('2098ff')
    rom=bytes(image)
if case in ('hudprobe','edit12','load12','game12','optnames','opt60','reload60','off60'):
    assert not jp
    if os.environ.get('FE_TEST_ROM'):
        rom=Path(os.environ['FE_TEST_ROM']).read_bytes()
if case=='jpvoices':
    import fe_usa_voices
    assert not jp
    rom=fe_usa_voices.fixture(Path(os.environ['FE_TEST_ROM']).read_bytes())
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
if case in ('store','verify'):
    import subprocess
    assert dll.retro_get_memory_size(0)==size
    save=(c.c_ubyte*size).from_address(dll.retro_get_memory_data(0))
    if case=='verify':
        save[0x100:0x100+len(expected)]=sys.stdin.buffer.read()
    ram[0x14000:0x14000+len(expected)]=expected
    for _ in range(5):
        dll.retro_run()
    assert bytes(save[:2])==b'\x5a\xa5'
    payload=bytes(save[0x100:0x100+len(expected)])
    assert payload==expected
    print(case,width,size,len(payload))
    if case=='store':
        subprocess.run([sys.executable,__file__,'usa','verify',*sys.argv[3:]],input=expected+payload,check=True)
    sys.exit()
if case in ('goals','clocktest','savecall'):
    (fe_goal_test.save_tests if case=="savecall" else fe_goal_test.clock_tests if case=="clocktest" else fe_goal_test.exercise)(dll,c,rom)
    sys.exit()
if case=='jpvoices':
    fe_usa_voices.exercise(dll,c,rom)
    sys.exit()
def snap():
    data,w,h,s=screen
    def chunk(t,x):return struct.pack('>I',len(x))+t+x+struct.pack('>I',zlib.crc32(t+x))
    raw=bytearray()
    for y in range(h):
        raw.append(0)
        for v, in struct.iter_unpack('<H',data[y*s:y*s+w*2]):
            raw.extend((v>>11<<3,(v>>5&63)*4,(v&31)*8))
    Path('../'+sys.argv[1]+('-black' if 'checkblack' in sys.argv else '-switch' if 'checkplayers' in sys.argv else '')+'.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))
match_trace=case=='hudprobe' and os.getenv('FE_MATCH_TRACE')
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
if case=='tracegoals':
    assert dll.retro_get_memory_size(0)==16384
    trace=(c.c_ushort*5).from_address(dll.retro_get_memory_data(0)+0x2000)
    cases['tracegoals']=cases['cpu']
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
last_trace=None
if case in ('edit12','load12','game12','optnames','opt60','reload60','off60'):
    save_size=65536 if case in ('opt60','reload60','off60') else 16384
    assert dll.retro_get_memory_size(0)==save_size
    save=(c.c_ubyte*save_size).from_address(dll.retro_get_memory_data(0))
    if case in ('load12','reload60'):
        save[:]=sys.stdin.buffer.read()
    if case=='game12':
        save[:2]=b'N1'
        save[256:256+8640]=bytes(ord(ch)+39 for ch in 'ALBUQUERQUES')*720
    cases['edit12']='hold A '+'A '*12+'S 300'
    cases['optnames']='220 S 60 S 60 S 60 S 75 A 60 A 100 d 20 d 20 d 20 r 20 A 100 d A 30 A '+'A '*12+'B L u '+'X '*1+'A r '+'A '*12+'S 100 A 120 d 30'
    cases['load12']='hold 30'
    cases['reload60']='hold 30'
    cases['off60']='hold 163 S 60 S 60 S 60 S 75 A 60 A 100 d 20 d 20 d 20 r 20 A 130'
    # Visit every team and edit player 1. Then wrap and edit player 20 of the final team.
    teams=int(os.environ.get('FE_TEAMS','60'))
    assert teams in (42,48,54,60)
    name_bytes=teams*240
    cases['opt60']=cases['optnames'].split(' A A A ')[0]+' A A R '+('r A R '*(teams-1))+'B L u X A '+'A '*12+'S 110 A 130 d 40'
    cases['game12']='220 S 60 S 60 S 60 S 75 A 60 A 60 A 60 A 60 A 60 A 60 A 60 A 60 A 60 S 75 A 100 S 80 S 90 S 90 S 150 120 A 60 A 60 A 60 S 90 180'
if case in cases and case not in ('pad','edit12','load12','game12','optnames','opt60','reload60','off60') and not jp:
    raise SystemExit('Roteiro exclusivo da vers?o japonesa')
def face_color(index):
    rgb=(0x9051cd,0x247bec,0xffaf00,0xff5814,0xff246d)[index]
    return (rgb>>19)|((rgb>>11&31)<<5)|((rgb>>3&31)<<10)
def check_face(team,index):
    side=ram[0xda5+team*256]>>7
    v=struct.unpack_from('<H',ram,0x2c24+side*8)[0]
    assert v==face_color(index),(team,side,index,v)
    return side
for token in cases.get(case,' '.join(sys.argv[3:] if case=='hudprobe' else sys.argv[2:])).split():
    if case=='hudprobe' and token=='cards':
        # Replay from a real kickoff. Only gamepad inputs vary.
        import random
        ids=list(map(int,os.environ['FE_EXTRAS'].split(',')))
        size=dll.retro_serialize_size()
        state=c.create_string_buffer(size)
        assert dll.retro_serialize(state,size)
        for seed in range(int(sys.argv[-1]),int(sys.argv[-1])+60):
            assert dll.retro_unserialize(state,size)
            rng=random.Random(seed)
            prev=0
            schedule={0:'dY',50:'lB',130+(seed%30)-15:['Y','lY','uY','dY','rY','luY'][seed//30] if seed<180 else 'Y',204:'dB',277:'rA'}
            events=[]
            end=580
            for t in range(2500):
                if t>=end:break
                if not t or t>=change:
                    keys=rng.choice(['l','l','u','d','r','lu','ld',''])+rng.choice(['Y','Y','A','A','B'])
                    key=sum(1<<'BYsSudlrAXLR'.index(k) for k in keys)
                    change=t+rng.randrange(42,106)
                    release=t+4
                if os.getenv('FE_TACKLE'):
                    key=sum(1<<'BYsSudlrAXLR'.index(k) for at,buttons in schedule.items() if at<=t<at+4 for k in buttons)
                    release=-1
                if t==release:key=0
                dll.retro_run()
                v=ram[0x1d08]
                if v and v!=prev:
                    events.append((t,v if v<75 else 'jp'+str(ids[v-75]) if v-75<len(ids) else '?'))
                    if v in (41,42,43):end=t+205
                    if v==7:break
                prev=v
            if any(v in (40,41,42,35,5) for _,v in events) or seed%5==0:print(seed,events,flush=True)
        sys.exit()
    if case=='hudprobe' and token=='recordfaces':
        import subprocess
        with subprocess.Popen(['ffmpeg','-loglevel','error','-f','rawvideo','-pix_fmt','rgb565le',
              '-s','256x224','-r','20','-i','-','-vf','scale=1024:896:flags=neighbor',
              '-c:v','libx264','-threads','2','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',
              '-y','docs/fe-carinhas.mp4'],stdin=subprocess.PIPE) as video_out:
            for frame in range(420):
                dll.retro_run()
                if frame%3:continue
                data,width,height,pitch=screen
                assert (width,height)==(256,224)
                for y in range(height):video_out.stdin.write(data[y*pitch:y*pitch+512])
        assert video_out.returncode==0
        continue
    if case=='hudprobe' and token=='checkfaces':
        for i in range(5):
            frames=[set(),set()]
            for team,base in enumerate((0x3e08,0x3ed0)):
                for player in range(20):ram[base+10*player]=(i+team)%5
            for f in range(72):
                dll.retro_run()
                if f<4:continue
                data,width,height,pitch=screen
                for team in range(2):
                    index=(i+team)%5
                    side=check_face(team,index)
                    color=face_color(index)
                    pixel=(color&31)<<11|((color>>5)&31)<<6|(color>>10)
                    crop=b''.join(data[y*pitch+side*480:y*pitch+side*480+32] for y in range(191,207))
                    mask=tuple(j for j,(value,) in enumerate(struct.iter_unpack('<H',crop)) if value&0xffdf==pixel)
                    if mask:frames[side].add(mask)
                if f==30 and i<4:capture()
            print('condition',i,'distinct face masks',list(map(len,frames)))
            if min(map(len,frames))<2: print('missing',hex(pixel),sorted(set(v for v, in struct.iter_unpack('<H',crop))))
            assert min(map(len,frames))>=2
        continue
    if case=='hudprobe' and token=='moods':
        for base in (0x3e08,0x3ed0):
            for i in range(20): ram[base+10*i]=i%5
        continue
    if case=='hudprobe' and token in ('checkcolors','checkplayers','checkblack'):
        # Alter the active roster after kickoff. Vary the sides independently.
        colors=[0x8310be,0x103ddd,0xe8ac00,0xe75000,0xe00078]
        def bgr(rgb):return (rgb>>19)|((rgb>>11&31)<<5)|((rgb>>3&31)<<10)
        if token=='checkplayers':
            visited=[set(),set()]
            pending=[None,None]
            for frame in range(240):
                dll.retro_run()
                for team in range(2):
                    player=ram[0x16da+team*2]//2
                    if player>=20: continue
                    side=ram[0xda5+team*256]>>7
                    pair=struct.unpack_from('<HH',ram,0x2c12+8*side)
                    if 'checkfaces' in sys.argv:
                        # The hook runs before the native name DMA builder updates
                        # 16DA/DC. A VBlank may split this one transition.
                        current=struct.unpack_from('<H',ram,0x2c24+side*8)[0]
                        if pending[team] is not None:
                            assert player==pending[team],(frame,team,player,pending)
                            pending[team]=None
                        if current!=face_color(player%5):
                            target=ram[0x16e4]//2
                            print('transition',frame,team,player,target,current,pair)
                            check_face(team,target%5)
                            pending[team]=target
                            player=target
                        check_face(team,player%5)
                    assert pair==(bgr(colors[player%5]),32767),(team,frame,player,pair)
                    visited[team].add(player)
            print('HUD players',visited)
            assert max(map(len,visited))>1
            continue
        for index in range(5):
            for team,base in enumerate((0x3e08,0x3ed0)):
                for player in range(20):ram[base+10*player]=(index+team)%5
            for _ in range(6):dll.retro_run()
            for team in range(2):
                side=ram[0xda5+team*256]>>7
                pair=struct.unpack_from('<HH',ram,0x2c12+8*side)
                expected=bgr(colors[(index+team)%5])
                assert pair==(expected,0 if token=='checkblack' else 32767),(team,index,side,pair,expected)
            if index!=4:capture()
        print('10 palette checks passed')
        continue
    if token=='_':
        capture()
        continue
    if token=='hold':key=4;n=45
    elif token.isdigit():key=0;n=int(token)
    else:key=sum(1<<'BYsSudlrAXLR'.index(k) for k in token);n=4
    prev=bytes(ram)
    for frame in range(n+12):
        if frame==n:key=0
        dll.retro_run()
        tick+=1
        if match_trace and tick>1500:
            size=struct.unpack_from('<H',ram,0x17a2)[0]
            if size<=48 and size%2==0:
                q=struct.unpack_from('<%dH'%(size//2),ram,0x14a0)
                if q and q!=qprev:
                    ids=[struct.unpack_from('<H',rom,0x92a2+k)[0]&1023 if k<231 else k for k in q]
                    print('QUEUE',tick,ids,*[hex(struct.unpack_from('<H',ram,k)[0]) for k in (0x16e8,0xda2,0xea2,0x19d0,0x19d2,0x1e4c)])
                qprev=q
        state=tuple(struct.unpack_from('<H',ram,k)[0] for k in (0x1d08,0x1d2e,0x14a0,0x1900))
        if state!=last and 0<state[0]<=574 and (not last or state[0]!=last[0]):
            print(tick,token,state)
        last=state
        if case in ('cpu','tracegoals') and tick>1500:
            if case=='tracegoals' and tuple(trace)!=last_trace:
                last_trace=tuple(trace)
                print('ENTRY',tick,*map(hex,trace))
            if tick in (8431,12062,12515,17018):
                flags=[hex(struct.unpack_from('<H',ram,k)[0]) for k in (0x488,0x19d0,0x17b2,0x3a)]
                print('flags',tick,*flags)
            if case=='cpu' and tick in (12515,17018):
                expected=59 if tick==12515 else 90
                slot=0x3ff4 if expected==59 else 0x3ff0
                assert bytes(ram[slot:slot+2])==bytes(2)
            size=struct.unpack_from('<H',ram,0x17a2)[0]
            if 0<size<=48 and size%2==0:
                q=struct.unpack_from('<%dH'%(size//2),ram,0x14a0)
                if q!=qprev:
                    ids=[struct.unpack_from('<H',rom,0x9264+k)[0]&1023 for k in q if k<=1710]
                    if case=='cpu' and tick in (12515,17018):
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
if case=='off60':
    assert bytes(ram[0x1538:0x153b])==bytes.fromhex('749b8a'),bytes(ram[0x1538:0x153b]).hex()
    assert bytes(save[0x8100:0x8100+name_bytes])==rom[0x228000:0x228000+name_bytes]
    print('Keyboard disabled, SELECT bypassed, native options and',teams*20,'names OK')
    sys.exit()
if case in ('opt60','reload60'):
    import subprocess
    assert bytes(save[0x8000:0x8002])==(b'N1' if teams==60 else bytes([78,teams]))
    expected=bytearray(rom[0x228000:0x228000+name_bytes])
    for team in range(teams):
        expected[team*240+min(team,11)]=rom[rom.index(bytes(range(104,130)),0x249000,0x24c000)+team]
    expected[-12:]=bytes([expected[(teams-1)*240+11]])*12
    actual=bytes(save[0x8100:0x8100+name_bytes])
    assert actual==expected,[(i,x,y) for i,(x,y) in enumerate(zip(actual,expected)) if x!=y][:15]
    assert bytes(save[0xc000:0xc000+teams*160])==b''.join(expected[i:i+8] for i in range(0,name_bytes,12))
    if case=='opt60':
        assert bytes(ram[0x1538:0x153b])==bytes.fromhex('749b8a') and ram[0x1574]==2
        subprocess.run([sys.executable,'-B',__file__,'usa','reload60'],input=bytes(save),check=True)
    print(case,teams,'teams,',teams*20,'names and short copies OK')
    sys.exit()
if case=='optnames':
    assert bytes(ram[0x1538:0x153b])==bytes.fromhex('749b8a')
    assert ram[0x1574]==2
    expected=bytearray(rom[0x184400:0x184400+8640])
    expected[:12]=bytes([0x68])*12
    expected[-12:]=bytes([0x69])*12
    assert bytes(save[256:256+8640])==expected
    assert bytes(save[0x2400:0x2400+5760])==b''.join(expected[i:i+8] for i in range(0,8640,12))
    print('Options, keyboard, 720 records and return OK')
    sys.exit()
if case in ('edit12','load12'):
    assert bytes(save[256:268])==bytes([0x68])*12, bytes(save[256:268]).hex()
    assert bytes(save[268:276])==rom[0x38196:0x3819e]
    assert bytes(save[256+719*12:264+719*12])==rom[0x3818e+719*8:0x38196+719*8]
    if case=='edit12':
        import subprocess
        assert bytes(save[0x2400:0x2408])==bytes([0x68])*8
        subprocess.run([sys.executable,'-B',__file__,'usa','load12'],input=bytes(save),check=True)
        sys.exit()
if case=='game12':
    assert bytes(ram[0xd478:0xd480])==bytes(ord(ch)+39 for ch in 'ALBUQUER')
    assert bytes(ram[0xd518:0xd520])==bytes(ord(ch)+39 for ch in 'ALBUQUER')
if match_trace or case=='load12':sys.exit()
capture()
if len(shots)>1:
    _,w,h,s=shots[-1]
    screen=(b''.join(t[0] for t in shots),w,h*len(shots),s)
snap()
