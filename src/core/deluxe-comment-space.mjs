import {closeupHelper,CLOSEUP_HELPER_SLOT,CLOSEUP_PALETTE_SLOT} from './deluxe-player-closeup-helpers.mjs';
const word=v=>[v&255,v>>8&255];
const matches=(rom,pc,data)=>data.every((v,i)=>rom[pc+i]===v);
const empty=(rom,start,end)=>rom.subarray(start,end).every(v=>v===255);

// The intro already queues one 2816-byte upload per blank frame. Expand
// 176 shared half-tiles to WRAM before submitting the same DMA request.
// X = 4 * team, D = 0, A/X/Y 16-bit. Preserve DB across MVN.
// LDA.l list,X / PHX / TAX / LDA #15 / MVN $CB -> $7F / PLX.
// The upload finishes before the next flag reuses $7F:8000..8AFF.
const unpack=[
 0x8b,0xbf,0,0x82,0xd4,0xaa,0xa0,0,0x80,
 0xbf,0,0x80,0xcb,0xda,0xaa,0xa9,15,0,0x54,0x7f,0xcb,
 0xfa,0xe8,0xe8,0xc0,0,0x8b,0xd0,0xec,
 0xab,0xa9,0x7f,0,0x85,0,0xa9,0,0x80,0x6b
];
function flags(rom,spans){
 const directory=0x2a0200,bank=0x258000;
 const loaders=[0x177e55,0x177e99];
 const original=[0xbf,2,0x82,0xd4,0x85,0,0xbf,0,0x82,0xd4];
 if(!loaders.every(at=>matches(rom,at,original)))return false;
 if(!matches(rom,0x1bac0,[0x22,0x40,0xfe,0xae]))return false;
 const addresses=[],lists=new Map(),tiles=new Map(),data=[...unpack];
 for(let i=0;i<128;i++){
  const at=directory+i*4,pc=((rom[at+2]&127)<<15)+(rom[at]&255)+((rom[at+1]&127)<<8);
  if(rom[at+1]<128||rom[at+2]<128||rom[at+3]!==0)return false;
  if(i>=60&&pc!==addresses[0])return false;
  const first=pc<0x258000?0x250800:pc&~32767;
  if((pc-first)%2816)return false;
  addresses.push(pc);
  if(lists.has(pc))continue;
  if(pc<0x250800||pc+2816>0x2a0000||(pc&32767)+2816>32768)return false;
  const refs=[];
  for(let j=pc;j<pc+2816;j+=16){
   const tile=rom.subarray(j,j+16),key=tile.join(',');
   if(!tiles.has(key)){tiles.set(key,0x8000+data.length);data.push(...tile);}
   refs.push(...word(tiles.get(key)));
  }
  lists.set(pc,data.length);data.push(...refs);
 }
 // Only consume complete, contiguous flag records, never other graphics.
 const runs=[];
 for(const start of [...lists.keys()].sort((a,b)=>a-b)){
  const last=runs.at(-1);
  if(last&&last.end>start)return false;
  if(last?.end===start&&start%32768)last.end+=2816;
  else runs.push({start,end:start+2816});
 }
 const storage=runs.find(r=>r.start===bank);
 if(!storage||data.length>32768||!empty(rom,storage.end,bank+data.length))return false;
 rom.set(data,bank);
 addresses.forEach((pc,i)=>rom.set([...word(lists.get(pc)),0xcb,0],directory+i*4));
 for(const at of loaders)rom.set([0x22,0,0x80,0xcb,...Array(6).fill(0xea)],at);
 for(const r of runs){
  if(r===storage)continue;
  spans.push(r);
 }
 return true;
}
function palettes(rom,spans){
 if(!matches(rom,CLOSEUP_HELPER_SLOT,closeupHelper()))return false;
 const index=[],colors=[],unique=new Map();
 for(let i=0;i<1200;i++){
  const pc=CLOSEUP_PALETTE_SLOT+i*32,bytes=rom.subarray(pc,pc+32),key=bytes.join(',');
  if(!unique.has(key)){unique.set(key,0x8000+2400+colors.length);colors.push(...bytes);}
  index.push(...word(unique.get(key)));
 }
 if(index.length+colors.length>32768)return false;
 rom.set([...index,...colors],CLOSEUP_PALETTE_SLOT);
 rom.set(closeupHelper(true),CLOSEUP_HELPER_SLOT);
 spans.push({start:CLOSEUP_PALETTE_SLOT+index.length+colors.length,end:0x2c0000});
 spans.push({start:0x2c0000,end:0x2c1600});
 return true;
}
export function compactPresentation(rom,spans){
 if(!flags(rom,spans)||!palettes(rom,spans))return false;
 spans.sort((a,b)=>a.start-b.start);
 for(let i=1;i<spans.length;){
  const prev=spans[i-1],next=spans[i];
  if(prev.end>next.start)return false;
  if(prev.end===next.start&&next.start%32768){
   prev.end=next.end;spans.splice(i,1);
  }else i++;
 }
 return true;
}
