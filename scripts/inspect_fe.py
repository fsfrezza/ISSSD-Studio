import sys,zlib,struct,csv
from pathlib import Path
def read(folder,pattern,crc):
    data=next(folder.glob(pattern)).read_bytes()
    if zlib.crc32(data)!=crc:
        raise ValueError(pattern)
    return data
def index(data,base,end):
    for i in range(1,end):
        pos=base+i*3
        addr=int.from_bytes(data[pos:pos+3],"little")
        if not addr:
            continue
        assert addr & 0x8000 and addr>=0x800000
        offset=((addr>>16)&127)*32768+(addr&32767)
        size=struct.unpack_from("<H",data,offset)[0]*3
        headers=data[offset+2:offset+2+size:9]
        valid=size%9==0 and len(headers)*9==size and bool(headers[-1]&1) and not any(x&1 for x in headers[:-1])
        yield i,hex(addr),hex(offset+2),size,valid
folder=Path(sys.argv[1])
jp=read(folder,"Jikkyou*Fighting*.sfc",0xe7559d73)
us=read(folder,"*Deluxe (USA).sfc",0xa20e602)
from collections import Counter
for label,d,t,n in [('jp',jp,0x11c1d,575),('usa',us,0x11d98,75)]:
    counts=Counter()
    with open(Path(__file__).resolve().parents[1]/'docs'/('fe-'+label+'.csv'),'w',newline='') as f:
        w=csv.writer(f)
        w.writerow(['id','lorom_header','pc_payload','declared_bytes','first_end_bytes','status'])
        for i,addr,pc,size,valid in index(d,t,n):
            start=int(pc,16)
            end=next((k+9 for k in range(0,size-8,9) if d[start+k]&1),None)
            status='exact' if valid else 'early' if end else 'unverified'
            counts[status]+=1
            w.writerow([i,addr,pc,size,end,status])
    print(label,counts)
    if label=='jp':
        docs=Path(__file__).resolve().parents[1]/'docs'
        with (docs/'fe-escuta.csv').open(encoding='utf8') as f:
            tags={int(i):tag for i,tag in list(csv.reader(f))[1:]}
        sources={}
        with (docs/'fe-jp-catalogo.csv').open('w',encoding='utf8',newline='') as f:
            w=csv.writer(f)
            w.writerow(['id','fonte','grupo','tema','deslocamentos_decimais_9264'])
            for i,addr,pc,*_ in index(d,t,n):
                ref=sources.setdefault(pc,i)
                tag=tags[ref]
                group=('comentário provável' if tag.startswith('!') else
                       'pergunta provável' if tag.startswith('?') else
                       'efeito' if ref in (120,121) else
                       'título' if ref in (40,41) else
                       'número' if tag.startswith('camisa') else
                       'equipe ou local' if 149<=ref<=237 or ref in (2,518,519,520,521,522,526) else
                       'placar' if 476<=ref<=494 else 'narração ou reação')
                offsets=[str(k) for k in range(0,1713,3)
                         if struct.unpack_from('<H',d,0x9264+k)[0]&1023==i]
                w.writerow([i,ref,group,tag.lstrip('!?'),' '.join(offsets)])
        assert len(sources)==len(tags)==495
        with (docs/'fe-chamadas.csv').open('w',encoding='utf8',newline='') as f:
            w=csv.writer(f)
            w.writerow(['pc_candidato','indice_dec','id','tema','instrucao_seguinte'])
            by_id={i:sources[pc] for i,_,pc,*_ in index(d,t,n)}
            for pc in range(0x359cb,0x37460):
                if d[pc]!=0xa9:
                    continue
                k=struct.unpack_from('<H',d,pc+1)[0]
                if k%3 or k>1710:
                    continue
                voice=struct.unpack_from('<H',d,0x9264+k)[0]&1023
                tag=tags.get(by_id.get(voice),'')
                if tag.startswith(('!','?')):
                    w.writerow([hex(pc),k,voice,tag[1:],d[pc+3:pc+6].hex()])

    # Trace the consecutive (10-bit sound ID, timer) records at the playback site.
    offset=0x9267 if label=='jp' else 0x92a5
    first=struct.unpack_from('<H',d,offset)[0]
    length=0
    while first+length<n:
        voice,delay=struct.unpack_from('<HB',d,offset+length*3)
        if voice!=first+length or not delay:
            break
        length+=1
    print(label,'sequential run',first,length)
    for field,signature in [('palette','49010a0a0a0a05c897c4'),
                            ('hair','c90e9002a90105c897c4'),
                            ('position','a5c0c9079002a9020a0a0a0a05c897c4')]:
        pattern=bytes.fromhex(signature)
        assert d.count(pattern)==1
        site=d.index(pattern)
        gate=d.rindex(bytes.fromhex('890020'),site-96,site)
        assert bytes.fromhex('c90000') in d[gate:site] and bytes.fromhex('c90b00') in d[gate:site]
        print(label,field,hex(gate),hex(site))
    print('unique payload offsets',len({r[2] for r in index(d,t,n)}))
print('matching squads',sum(us[p:p+140] in jp[0x50000:0x51400] for p in range(0x50000,0x513b0,140)))

