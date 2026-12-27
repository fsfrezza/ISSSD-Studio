import {activeMenuScenes,menuFrames,menuNavigation} from './deluxe-menu-design-frames.mjs';
import {deluxeGroupView} from './deluxe-team-identity.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {GRADE_BADGE,GRADE_PARTICIPANTS,gradeParticipantColor,gradeBadgeTiles} from './deluxe-grade-participant.mjs';
import {gradeFrames,GRADE_TILE_SLOTS} from './deluxe-grade-scene.mjs';
const w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255],cpu=p=>0x800000|((p>>15)<<16)|0x8000|(p&32767);
class Code{constructor(){this.b=[];this.labels={};this.refs=[];}put(...b){this.b.push(...b);return this;}label(n){this.labels[n]=this.b.length;return this;}branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82);this.refs.push([this.b.length,n]);return this.put(0,0);}finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=d>>8&255;}return Uint8Array.from(this.b);}}
// Two independent screen pages. The original graphics occupying these VRAM
// ranges are backed up to the SRAM tail, then restored before leaving selection.
// The first 8 KiB (password save and gameplay rule state) are never touched.
export const GRADE_PAGES=Object.freeze([{tiles:0x2000,map:0x1800,backup:0x2000},{tiles:0x5000,map:0x1c00,backup:0x5000}]);
export const GRADE_SRAM_SIZE=5; // 32 KiB, 24 KiB of temporary graphics after existing 8 KiB.
// Last native setup task, before it starts the visible fade-in.
export const GRADE_ENTRY_TASK=0xacbc;
export const GRADE_NAVIGATION_TASKS=Object.freeze([0xacc4,0xae30,0xad13,0xad1c,0xabe1,0xabfb,0xac04,0xac0d,0xacaa,0xacb3,0xacbc,0xad8d,0xadeb,0xadf1,0x86dd]);
const active=0x7e1f16,ptr=0x7e1f12,bank=0x7e1f14,shown=0x7e1f10,page=0x7e1f18,target=0x7e1f1a,offset=0x7e1f1c,limit=0x7e1f1e,stop=0x7e1f20,dest=0x7e1f22,magic=0x5347;
const startRecord=12,owner=0x7e1f24,pending=0x7e1f26,shownPlayer=0x7e1f28,wantedPlayer=0x7e1f2a,forcePlayer=0x7e1f2c,playerColor=0x7e1f2e;
// Co-locate tiles shared across teams, so whole contiguous DMA runs can
// be reused from ROM. Flip-normalization keeps physically identical tiles
// identical even if their first occurrence in the screen used another flip.
export function prepareGradePages(frames,families=[],gradeCount=0){
 const reverse=Uint8Array.from({length:256},(_,v)=>{let n=0;for(let i=0;i<8;i++)n=(n<<1)|(v>>i&1);return n;});
 const keys=new Map(),frequency=new Map(),familyFrequency=new Map(),slotMap=new Map(GRADE_TILE_SLOTS.map((slot,i)=>[slot,i]));
 const all=frames.map((f,frameIndex)=>{
  if(!f)return null;
  const tiles=[],family=families[frameIndex]??0;
  if(!familyFrequency.has(family))familyFrequency.set(family,new Map());
  const local=familyFrequency.get(family);
  for(let i=0;i<f.count;i++){
   const src=f.blocks[i>>6].slice((i&63)*32,(i&63)*32+32);let best=null;
   for(let flip=0;flip<4;flip++){const bytes=Uint8Array.from({length:32},(_,j)=>{const v=src[(j&17)|((j&14)^((flip&2)?14:0))];return (flip&1)?reverse[v]:v;});const key=Array.from(bytes).join(',');if(!best||key<best.key)best={key,bytes,flip:flip<<14};}
   if(!keys.has(best.key))keys.set(best.key,best.bytes);
   frequency.set(best.key,(frequency.get(best.key)??0)+1);local.set(best.key,(local.get(best.key)??0)+1);tiles.push(best);
  }
  return {f,tiles,family};
 });
 const total=all.filter(Boolean).length,common=[...frequency.values()].filter(n=>n===total).length;
 return {common,frames:all.map((row,frameIndex)=>{
  if(!row)return null;const {f,tiles,family}=row,local=familyFrequency.get(family);
  // Global common tiles must remain identical on both VRAM pages. Then
  // cluster the common tiles of each menu/group, making their DMA blocks
  // exactly reusable even if the rest of the screen changes.
  const sorted=tiles.map((t,i)=>({...t,i})).sort((a,b)=>(frequency.get(b.key)===total)-(frequency.get(a.key)===total)||local.get(b.key)-local.get(a.key)||frequency.get(b.key)-frequency.get(a.key)||(a.key<b.key?-1:a.key>b.key?1:0));
  const index=new Map(sorted.map((t,i)=>[t.i,i])),map=f.tilemap.slice(0,1792),bytes=new Uint8Array(sorted.length*32);
  sorted.forEach((t,i)=>bytes.set(keys.get(t.key),i*32));
  for(let j=0;j<map.length;j+=2){const v=map[j]|map[j+1]<<8,old=slotMap.get(v&1023);if(old===undefined||!index.has(old))throw Error('Grade: tile inválido');const n=((v&0xfc00)^tiles[old].flip)|index.get(old);map[j]=n&255;map[j+1]=n>>8;}
  if(frameIndex<gradeCount){
   if(sorted.length>GRADE_BADGE.tile)throw Error('Grade: não há tiles disponíveis para identificar o jogador.');
   const cell=(GRADE_BADGE.y/8*32+GRADE_BADGE.x/8)*2;
   map.set([...w(GRADE_BADGE.tile),...w(GRADE_BADGE.tile+1)],cell);
  }
  return {map,bytes,count:sorted.length,palette:f.palette};
 })};
}
// These banks have bounded Deluxe allocations (names, flags, patterns,
// helpers, intro flags, portraits and the crest directory). Scene storage is
// placed *after* every other writer, only in erased tails. The lower bounds
// below preserve the fixed record arrays, including unused FF records.
// Never use F0-F3 (ZSNES reads them as SRAM) or the original 2 MiB.
const LOWER_TAIL_FLOORS=new Map([
 [0x200000,0x204000], // 60 x 160-byte player names
 [0x210000,0x216000], // compressed team names + raw label table
 [0x218000,0x21c000], // 67 x 192-byte flags
 [0x220000,0x224000], // compressed field flags (variable end)
 [0x230000,0x234000], // 60 x 256-byte uniform patterns
 [0x238000,0x23a000], // team visual helpers (variable end)
 [0x240000,0x245000], // opening media and tactical directories
 [0x2a0000,0x2a7800], // goalkeeper/statistics helpers (small tail only)
 [0x2c0000,0x2c4000], // close-up palettes, second bank
 [0x2c8000,0x2cc000], // close-up code and palette records
 [0x2d8000,0x2d8000], // relocated crest directory and other dynamic assets
]);
export function gradeFreeSpans(out){
 const free=[];
 for(let bank=0x3f0000;bank>=0x200000;bank-=0x8000){
  if(bank>=0x380000&&bank<0x3a0000)continue;
  const end=bank+0x8000;let last=end;
  while(last>bank&&out[last-1]===255)last--;
  if(last===bank){free.push({start:bank,end});continue;}
  // The original high-bank policy remains; reclaim documented safe lower
  // tails too. Leave 4 KiB past the last occupied byte for padding/sentinels.
  const floor=LOWER_TAIL_FLOORS.get(bank)??(bank>=0x2f0000?bank:null);
  if(floor===null)continue;
  const start=Math.max(floor,(last+0x1000+1)&~1);
  if(end-start>=2048)free.push({start,end});
 }
 return free;
}
export function allocateScene(input,frames,chunk){
 const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 const free=gradeFreeSpans(out),capacity=free.reduce((n,f)=>n+f.end-f.start,0);
 function alloc(bytes){
  const size=(bytes.length+1)&~1;
  // Best fit avoids wasting the few large spans on small palette/tile data.
  let f=null;for(const span of free)if(span.end-span.start>=size&&(!f||span.end-span.start<f.end-f.start))f=span;
  if(!f)throw Error('Grade: espaço de ROM insuficiente para a composição completa.');
  const at=f.end-size;f.end=at;out.set(bytes,at);return cpu(at);
 }
 // Reserve a contiguous area for the NMI routine and input dispatches before
 // choosing a packing strategy; successful packing cannot fail on code later.
 const runtimeAt=alloc(new Uint8Array(4096).fill(255));
 let runtimePos=0;
 const allocRuntime=bytes=>{const size=(bytes.length+1)&~1;if(runtimePos+size>4096)throw Error('Grade: código excede reserva.');const address=runtimeAt+runtimePos,pc=((address>>16&127)*32768)+(address&32767);out.set(bytes,pc);runtimePos+=size;return address;};
 const table=new Uint8Array(128*4),dictionary=new Map(),rows=[];
 const intern=bytes=>{const key=Array.from(bytes).join(',');if(!dictionary.has(key))dictionary.set(key,{bytes,address:0});return dictionary.get(key);};
 for(const [i,f] of frames.entries()){
  if(!f)continue;
  const n=Math.ceil(f.count/chunk),bytes=new Uint8Array(n*chunk*32);bytes.set(f.bytes);
  const row={i,map:intern(f.map),palette:intern(f.palette),tiles:[]};
  for(let j=0;j<n;j++)row.tiles.push(intern(bytes.slice(j*chunk*32,(j+1)*chunk*32)));
  rows.push(row);
 }
 // Place larger records first and deduplicate their exact bytes across the
 // entire atlas; no tile, map, text or palette is reduced or approximated.
 const unique=[...dictionary.values()].sort((a,b)=>b.bytes.length-a.bytes.length);
 const required=4096+table.length+unique.reduce((n,x)=>n+((x.bytes.length+1)&~1),0)+rows.reduce((n,r)=>n+startRecord+r.tiles.length*4,0);
 if(required>capacity)throw Error('Grade: espaço de ROM insuficiente para a composição completa ('+required+' bytes de gráficos e código; '+capacity+' disponíveis).');
 // Frame records can themselves be large when using the single-tile fallback.
 // Allocate placeholders in the same size-sorted pass as the shared blocks.
 const placements=[...unique,...rows.map(r=>({bytes:new Uint8Array(startRecord+r.tiles.length*4),row:r})),{bytes:table,table:true}].sort((a,b)=>b.bytes.length-a.bytes.length);
 let tableAt;
 for(const entry of placements){entry.address=alloc(entry.bytes);if(entry.row)entry.row.address=entry.address;if(entry.table)tableAt=entry.address;}
 const pc=a=>((a>>16&127)*32768)+(a&32767);
 for(const r of rows){
  const record=[...l(r.map.address),0,...l(r.palette.address),0,...w(startRecord+r.tiles.length*4),0,0];
  for(const tile of r.tiles)record.push(...l(tile.address),0);
  out.set(record,pc(r.address));table.set([...l(r.address),0],r.i*4);
 }
 out.set(table,pc(tableAt));
 return {out,alloc:allocRuntime,tableAt,capacity,required};
}
export async function applyDeluxeGradeScene(input,base,playerBase,project,options,gradeActive=true){
 const menus=activeMenuScenes(project.changes),raw=gradeActive?gradeFrames(base,playerBase,project,options):[];
 const gradeCount=raw.length;const menu=await menuFrames(project,options);menu.forEach((f,i)=>{raw[i]=f;});
 const families=[];
 if(gradeActive)deluxeGroupView(base,project).forEach((g,i)=>g.teams.forEach(t=>{families[t.projectSlot]=i+10;}));
 for(const m of menus)for(let i=0;i<m.count*(m.variants??1);i++)families[m.offset+i]=m.owner;
 const prepared=prepareGradePages(raw,families,gradeCount),frames=prepared.frames;
 let state,chunk;for(const n of [8,4,2,1]){try{state=allocateScene(input,frames,n);chunk=n;break;}catch(e){if(n===1||!/espaço de ROM/.test(e.message))throw e;}}
 const commonChunks=Math.floor(prepared.common/chunk),commonOffset=startRecord+commonChunks*4,commonWords=commonChunks*chunk*16;
 const {out,alloc,tableAt}=state;const zeroAt=alloc(Uint8Array.of(0,0));
 const hex555=s=>[1,3,5].reduce((n,at,i)=>n|(Math.round(parseInt(s.slice(at,at+2),16)*31/255)<<(i*5)),0);
 let badgeAt,colorAt;
 if(gradeActive){
  const p=effectiveDesign(project.changes,'05').palette,first=raw.find(Boolean).palette;
  const paletteIndex=color=>{const value=hex555(color);for(let i=1;i<16;i++)if((first[i*2]|first[i*2+1]<<8)===value)return i;return 1;};
  badgeAt=alloc(Uint8Array.from(GRADE_PARTICIPANTS.flatMap((_,i)=>Array.from(gradeBadgeTiles(i,paletteIndex(p.header),paletteIndex(p.title))))));
  colorAt=alloc(Uint8Array.from(GRADE_PARTICIPANTS.flatMap((_,i)=>w(hex555(gradeParticipantColor(p.background,i))))));
 }
 out[0x7fd6]=out[0x7fd6]===2?2:1;out[0x7fd8]=Math.max(out[0x7fd8],GRADE_SRAM_SIZE);
 const c=new Code(),lda=a=>c.put(0xaf,...l(a)),sta=a=>c.put(0x8f,...l(a)),set=(a,v)=>c.put(0xa9,...w(v),0x8f,...l(a)),cmp=v=>c.put(0xc9,...w(v));
 const reg8=(a,v)=>c.put(0xe2,0x20,0xa9,v,0x8f,...l(a),0xc2,0x20);
 const dma=()=>reg8(0x00420b,1);
 const blank=()=>{reg8(0x002100,0x80);reg8(0x002115,0x80);};
 // Read the latched scanline and leave enough time for the complete DMA.
 // Native VRAM jobs can use an unpredictable part of the same vblank.
 const vblankGuard=(name,lastLine,fail)=>{
  c.put(0xe2,0x20,0xaf,...l(0x004212),0x29,0x80).branch(0xf0,name+'Fail');
  c.put(0xaf,...l(0x002137),0xaf,...l(0x00213d),0x48,0xaf,...l(0x00213d),0x29,1).branch(0xd0,name+'High');
  c.put(0x68,0xc9,lastLine).branch(0xb0,name+'Fail');
  c.put(0xc2,0x20).branch(0x80,name+'OK');
  c.label(name+'High').put(0x68);
  c.label(name+'Fail').put(0xc2,0x20).branch(0x80,fail);
  c.label(name+'OK');
 };

 // The SRAM copy is only made on entry/exit, never while navigating.
 const backup=(reverse)=>{for(const p of GRADE_PAGES){set(0x002116,p.tiles);if(reverse)lda(0x002139);set(0x004300,reverse?0x3981:0x1801);set(0x004302,p.backup);reg8(0x004304,0x70);set(0x004305,0x3000);dma();}};
 // Keep native task variables, registers, and direct page untouched.
 c.put(0x22,...l(0xa4b741),0x08,0xc2,0x30,0x48,0xda,0x5a,0x8b,0x0b,0xa9,0,0,0x5b,0x4b,0xab);
 // Only claim the PPU during the setup/fade belonging to an enabled screen.
 // Shared fade task by itself is not sufficient to identify a screen.
 lda(active);cmp(magic);c.branch(0xf0,'already');
 lda(0x7e153a);cmp(0x85);c.branch(0xd0,'checkSetup');
 lda(0x7e1538);
 if(gradeActive){cmp(GRADE_ENTRY_TASK);c.branch(0xf0,'gradeEnter');cmp(0xacc4);c.branch(0xf0,'gradeEnter');}
 cmp(0x86dd);c.branch(0xd0,'clearPending');lda(pending);
 for(const m of menus){cmp(m.owner);c.branch(0xf0,'menuEnter');}
 c.branch(0x80,'end');
 c.label('checkSetup');
 for(const m of menus){
  const skip='setupSkip'+m.owner;
  lda(0x7e153a);cmp(m.bank);c.branch(0xd0,skip);
  lda(0x7e1538);cmp(m.entry);c.branch(0xd0,skip);
  if(m.id==='04'&&m.context!=='friendly'){lda(0x7e1648);c.put(0x29,0,4);cmp(m.context==='tournament'?0x400:0);c.branch(0xd0,skip);}
  set(pending,m.owner);c.branch(0x80,'end');c.label(skip);
 }
 c.label('clearPending');set(pending,0);c.branch(0x80,'end');
 c.label('gradeEnter');set(owner,5);c.branch(0x80,'enter');
 c.label('menuEnter');sta(owner);
 c.label('enter');set(pending,0);
 blank();backup(true);set(active,magic);set(shown,0xffff);set(target,0xffff);set(page,1);
 c.branch(0x80,'idle');
 c.label('already');
 lda(0x7e153a);cmp(0x85);c.branch(0xd0,'activeNative');lda(0x7e1538);cmp(0x86dd);c.branch(0xf0,'continue');
 if(gradeActive){lda(owner);cmp(5);c.branch(0xd0,'leave');lda(0x7e1538);
 for(const t of GRADE_NAVIGATION_TASKS){cmp(t);c.branch(0xf0,'gradeNavigate');}
 c.branch(0x80,'leave');c.label('gradeNavigate');cmp(0xacc4);c.branch(0xd0,'continue');c.branch(0x80,'idle');}
 c.branch(0x80,'leave');
 c.label('activeNative');
 for(const m of menus){
  const skip='activeSkip'+m.owner;
  lda(owner);cmp(m.owner);c.branch(0xd0,skip);
  lda(0x7e153a);cmp(m.bank);c.branch(0xd0,'leave');
  lda(0x7e1538);
  for(const t of m.tasks){cmp(t);c.branch(0xf0,'idle');}
  c.branch(0x80,'leave');c.label(skip);
 }
 c.branch(0x80,'leave');
 c.label('idle');lda(target);cmp(0xffff);c.branch(0xd0,'continue');
 lda(owner);
 if(gradeActive){cmp(5);c.branch(0xf0,'gradeKey');}
 for(const m of menus){cmp(m.owner);c.branch(0xf0,'key'+m.owner);}
 c.branch(0x80,'display');
 c.label('gradeKey');lda(0x7e1526);cmp(gradeCount*2);c.branch(0xb0,'display');c.branch(0x80,'keyReady');
 for(const m of menus){c.label('key'+m.owner);lda(m.cursor);cmp(m.count);c.branch(0xb0,'display');
  if(m.context==='friendly'){
   // Native connected-controller count. Add 9 frames per connection count.
   lda(0x7e1560);cmp(1);c.branch(0x90,'friendlyOne');cmp(5);c.branch(0xb0,'friendlyOne');
   c.put(0x3a);sta(wantedPlayer);c.put(0x0a,0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));c.branch(0x80,'friendlyVariant');
   c.label('friendlyOne').put(0xa9,0,0);c.label('friendlyVariant').put(0x18,0x6f,...l(m.cursor));
  }
  c.put(0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');}
 c.label('keyReady');c.put(0xcf,...l(shown)).branch(0xf0,'display');
 sta(target);c.put(0x0a,0xaa,0xbf,...l(tableAt+2));sta(bank);c.put(0xbf,...l(tableAt));sta(ptr);
 set(offset,startRecord);lda(shown);cmp(0xffff);c.branch(0xf0,'offsetReady');set(offset,commonOffset);c.label('offsetReady');c.put(0xa9,0x10,0x1f,0x5b,0xa0,8,0,0xb7,2);sta(limit);
 lda(page);cmp(0);c.branch(0xf0,'destB');set(dest,GRADE_PAGES[0].tiles);c.branch(0x80,'destReady');
 c.label('destB');set(dest,GRADE_PAGES[1].tiles);c.label('destReady');lda(shown);cmp(0xffff);c.branch(0xf0,'continue');lda(dest);c.put(0x18,0x69,...w(commonWords));sta(dest);
 c.label('continue');lda(target);cmp(0xffff);c.branch(0xf0,'display');
 c.put(0xa9,0x10,0x1f,0x5b);
 lda(offset);c.put(0xcf,...l(limit)).branch(0xf0,'commit');
 // During movement the completed old page remains displayed. Transfer a
 // bounded amount in each vblank; first entry is allowed to fill at once.
 c.put(0x18,0x69,...w(32*4));sta(stop);lda(shown);cmp(0xffff);c.branch(0xd0,'batch');
 lda(limit);sta(stop);
 c.label('batch');reg8(0x002115,0x80);lda(dest);sta(0x002116);set(0x004300,0x1801);
 lda(offset);c.put(0xa8);
 const source=(size)=>{c.put(0xb7,2);sta(0x004302);c.put(0xc8,0xc8,0xe2,0x20,0xb7,2,0x8f,...l(0x004304),0xc2,0x20,0xc8,0xc8);set(0x004305,size);dma();};
 c.label('tiles');lda(shown);cmp(0xffff);c.branch(0xf0,'tileDMA');vblankGuard('tile',252,'batchDone');c.label('tileDMA');source(chunk*32);c.put(0x98);c.put(0xcf,...l(limit)).branch(0xf0,'batchDone');c.put(0xcf,...l(stop)).branch(0x90,'tiles');
 c.label('batchDone');c.put(0x98,0x38,0xef,...l(offset),0x0a,0x0a);for(let mul=1;mul<chunk;mul*=2)c.put(0x0a);c.put(0x18,0x6f,...l(dest));sta(dest);c.put(0x98);sta(offset);
 lda(shown);cmp(0xffff);c.branch(0xf0,'commit');c.branch(0x80,'display');
 // Map and palette are committed atomically on a separate vblank.
 c.label('commit');lda(shown);cmp(0xffff);c.branch(0xf0,'commitDMA');vblankGuard('commit',238,'display');c.label('commitDMA');reg8(0x002115,0x80);if(commonChunks){lda(shown);cmp(0xffff);c.branch(0xd0,'commonReady');set(0x002116,GRADE_PAGES[1].tiles);set(0x004300,0x1801);c.put(0xa0,...w(startRecord)).label('commonCopy');source(chunk*32);c.put(0xc0,...w(commonOffset)).branch(0x90,'commonCopy');c.label('commonReady');}lda(page);cmp(0);c.branch(0xf0,'mapB');set(0x002116,GRADE_PAGES[0].map);c.branch(0x80,'mapTransfer');
 c.label('mapB');set(0x002116,GRADE_PAGES[1].map);
 c.label('mapTransfer');set(0x004300,0x1801);c.put(0xa0,0,0);source(1792);
 set(0x004300,0x2200);reg8(0x002121,0);c.put(0xa0,4,0);source(256);
 lda(page);c.put(0x49,1,0);sta(page);lda(target);sta(shown);set(target,0xffff);
 if(gradeActive){set(shownPlayer,0xffff);set(forcePlayer,1);}

 c.label('display');lda(shown);cmp(0xffff);c.branch(0xf0,'end');
 if(gradeActive){
  lda(owner);cmp(5);c.branch(0xd0,'playerDone');
  // The ordinal belongs to the tournament/league, not to the alternating ports.
  lda(0x7e1520);c.put(0x29,2,0).branch(0xd0,'multiPlayer');
  lda(0x7e1522);c.put(0x29,1,0).branch(0xf0,'playerReady');
  // Stable native friendly controller mode: 1 = versus a human.
  // The live port pointer changes a few frames later and must not be used.
  lda(0x7e0052);c.put(0x29,0xff,0);cmp(1);c.branch(0xf0,'secondHuman');
  c.put(0xa9,8,0).branch(0x80,'playerReady');
  c.label('secondHuman').put(0xa9,1,0).branch(0x80,'playerReady');
  c.label('multiPlayer');lda(0x7e167e);cmp(8);c.branch(0x90,'playerReady');c.put(0xa9,0,0);
  c.label('playerReady');sta(wantedPlayer);c.put(0xcf,...l(shownPlayer)).branch(0xf0,'playerDone');
  lda(forcePlayer);cmp(1);c.branch(0xf0,'playerUpdate');vblankGuard('player',245,'playerDone');
  c.label('playerUpdate');reg8(0x002115,0x80);
  lda(page);cmp(0);c.branch(0xf0,'badgeA');set(0x002116,GRADE_PAGES[1].tiles+GRADE_BADGE.tile*16);c.branch(0x80,'badgeDMA');
  c.label('badgeA');set(0x002116,GRADE_PAGES[0].tiles+GRADE_BADGE.tile*16);
  c.label('badgeDMA');set(0x004300,0x1801);lda(wantedPlayer);
  for(let i=0;i<6;i++)c.put(0x0a);
  c.put(0x18,0x69,...w(badgeAt&65535));sta(0x004302);reg8(0x004304,badgeAt>>16);set(0x004305,64);dma();
  lda(wantedPlayer);c.put(0x0a,0xaa,0xbf,...l(colorAt));sta(playerColor);
  // CGRAM index 0 is transparent/backdrop; index 1 is the configured
  // background in all grade palettes. The remaining artwork colors stay intact.
  for(let i=0;i<8;i++){
   reg8(0x002121,i*16);lda(playerColor);c.put(0xe2,0x20);
   for(let j=0;j<4;j++)c.put(0x8f,...l(0x002122),0xeb);
   c.put(0xc2,0x20);
  }
  lda(wantedPlayer);sta(shownPlayer);set(forcePlayer,0);
  c.label('playerDone');
 }
 lda(page);cmp(0);c.branch(0xf0,'pageA');reg8(0x002107,0x1c);reg8(0x00210b,5);c.branch(0x80,'regs');
 c.label('pageA');reg8(0x002107,0x18);reg8(0x00210b,2);
 c.label('regs');for(const [r,v] of [[0x2105,1],[0x2106,0],[0x212c,1],[0x212d,0],[0x212e,0],[0x212f,0],[0x2130,0],[0x2131,0],[0x210d,0],[0x210d,0],[0x210e,0],[0x210e,0]])reg8(r,v);
 c.branch(0x80,'end');
 c.label('leave');blank();backup(false);for(const p of GRADE_PAGES){set(0x002116,p.map);set(0x004300,0x1809);set(0x004302,zeroAt&65535);reg8(0x004304,zeroAt>>16);set(0x004305,2048);dma();}
 set(active,0);set(owner,0);set(pending,0);set(shown,0xffff);set(target,0xffff);c.put(0xa9,0,0,0x5b,0x22,...l(0x80a310));reg8(0x00210b,0x22);
 // Keep the native fade/shadow flow and allow the original PPU sync again.
 c.label('end').put(0x2b,0xab,0x7a,0xfa,0x68,0x28,0x6b);
 const hook=0x15f,expected=[0x22,0x41,0xb7,0xa4];
 if(expected.some((v,i)=>base[hook+i]!==v||out[hook+i]!==v))throw Error('Grade: rotina de vblank incompatível.');
 out.set([0x22,...l(alloc(c.finish()))],hook);
 // Native NMI normally writes its own layer and scroll registers before the
 // custom hook. Make those writes conditional while our page owns the PPU.
 // Only native palette upload is skipped; the OAM queue still runs.
 let cave=0x7828;
 for(const [calls,old,entry,palette] of [[[0x14e,0xff],0x8232,0x8232,false],[[0x151],0x81b3,0x81b3,true],[[0x15c,0x102],0x82ac,0x82ac,false]]){
  const stub=[0x08,0x48,0xaf,...l(active),0xc9,...w(magic),0xd0,palette?9:3,0x68,0x28,...(palette?[0xe2,0x10,0xa0,1,0x4c,0xde,0x81]:[0x60]),0x68,0x28,0x4c,...w(entry)];
  for(const at of calls){if(base[at]!==0x20||base[at+1]!== (old&255)||base[at+2]!==old>>8||out[at]!==0x20||out[at+1]!== (old&255)||out[at+2]!==old>>8)throw Error('Grade: sincronização de PPU incompatível.');out.set([0x20,...w(0x8000+cave)],at);}
  if(out.subarray(cave,cave+stub.length).some(v=>v!==255))throw Error('Grade: reserva de sincronização ocupada.');
  out.set(stub,cave);cave+=stub.length;
 }
 // The friendly setup runs with NMI disabled on some transitions. Set the
 // owner immediately before its native fade call, even in that case.
 if(menus.some(m=>m.context==='friendly')){
  const at=0x0b*0x8000+(0xca3e&0x7fff),expected=[0x22,0x70,0x86,0x85];
  if(expected.some((v,i)=>out[at+i]!==v))throw Error('Entrada incompatível na distribuição de controles.');
  const stub=Uint8Array.from([0x08,0xc2,0x20,0x48,0xa9,6,0,0x8f,...l(pending),0x68,0x28,0x5c,...l(0x858670)]);
  out.set([0x22,...l(alloc(stub))],at);
 }
 // The native game still owns all confirmation/cancellation and mode setup.
 // Only directional dispatch is adapted to the geometry shown in the editor.
 for(const m of menus.filter(m=>m.owner!==4&&!m.nativeNavigation)){
  const n=new Code(),layout=effectiveDesign(project.changes,m.id).layout;
  const table=scene=>alloc(Uint8Array.from(menuNavigation(scene,layout).flatMap(w)));
  const tableAt=table(m),other=m.id==='04'?table(menus.find(x=>x.owner===4)):null;
  n.put(0x22,...l(m.input),0xe0,...w(m.first*2)).branch(0x90,'done');
  n.put(0xe0,...w((m.first+4)*2)).branch(0xb0,'done');
  n.put(0x48,0x8a,0x38,0xe9,...w(m.first*2),0x0a,0x0a,0x0a,0x18,0x6f,...l(m.cursor),0x6f,...l(m.cursor),0xaa);
  if(other){n.put(0xaf,...l(0x7e1648),0x29,0,4).branch(0xf0,'firstTable');n.put(0xbf,...l(other)).branch(0x80,'store');n.label('firstTable');}
  n.put(0xbf,...l(tableAt));n.label('store').put(0x8f,...l(m.cursor),0x68,0xa2,...w(m.noop*2));n.label('done').put(0x6b);
  const at=(m.bank&0x7f)*0x8000+(m.dispatch&0x7fff),expect=[0x22,...l(m.input)];
  if(expect.some((v,i)=>out[at+i]!==v))throw Error('Entrada incompatível no menu '+m.id);
  out.set([0x22,...l(alloc(n.finish()))],at);
 }
 return out;
}
