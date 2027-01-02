import {COMPETITION_INTRO_SCENE,competitionIntroMask,competitionIntroFrames} from './deluxe-competition-intro.mjs';
import {friendlyControlNavigation,gridNavigation,nextDesignSelection} from './deluxe-menu-design-renderer.mjs';
import {HANDICAP_SCENE,handicapSceneActive,compileHandicapComposition} from './deluxe-handicap-composition.mjs';
import {ANNOUNCEMENT_SCENE,announcementSceneActive,compileAnnouncementComposition} from './deluxe-announcement-composition.mjs';
import {allocateCompactScene,COMPACT_RECORD_TILES,COMPACT_RECORD_MAP,COMPACT_MAP_CHUNK,COMPACT_MAP_ROWS} from './deluxe-scene-compact-packing.mjs';
import {STADIUM_SCENE,stadiumSceneActive,stadiumDesignFrames,STADIUM_MAP_SPLIT} from './deluxe-stadium-design-runtime.mjs';
import {PREMATCH_HALFTIME_OFFSET,PREMATCH_KNOCKOUT_OFFSET,PREMATCH_SCENE,preMatchSceneActive,preMatchRawFrames,preMatchVariants,compilePreMatchHeaders,TEAM_HEADER_FIRST,TEAM_HEADER_TILES,TEAM_HEADER_BYTES,PREMATCH_MARKER_TILE} from './deluxe-prematch-design-runtime.mjs';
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
export const SCENE_RECORD_HEADER=16;
const inactiveKey=0x7e1f30,inactivePtr=0x7e1f34,inactiveBank=0x7e1f36,inactiveCount=0x7e1f38;
const startRecord=SCENE_RECORD_HEADER,owner=0x7e1f24,pending=0x7e1f26,shownPlayer=0x7e1f28,wantedPlayer=0x7e1f2a,forcePlayer=0x7e1f2c,playerColor=0x7e1f2e;
// Co-locate tiles shared across teams, so whole contiguous DMA runs can
// be reused from ROM. Flip-normalization keeps physically identical tiles
// identical even if their first occurrence in the screen used another flip.
export function prepareGradePages(frames,families=[],gradeCount=0,stableFamilies=new Set()){
 const reverse=Uint8Array.from({length:256},(_,v)=>{let n=0;for(let i=0;i<8;i++)n=(n<<1)|(v>>i&1);return n;});
 const keys=new Map(),frequency=new Map(),familyFrequency=new Map(),slotMap=new Map(GRADE_TILE_SLOTS.map((slot,i)=>[slot,i]));
 const canonical=new Map();
 const all=frames.map((f,frameIndex)=>{
  if(!f)return null;
  const tiles=[],family=families[frameIndex]??0;
  if(!familyFrequency.has(family))familyFrequency.set(family,new Map());
  const local=familyFrequency.get(family);
  for(let i=0;i<f.count;i++){
   const src=f.blocks[i>>6].slice((i&63)*32,(i&63)*32+32);let best=null;
   const sourceKey=String.fromCharCode(...src);
   best=canonical.get(sourceKey);
   if(!best){
    for(let flip=0;flip<4;flip++){
     const bytes=new Uint8Array(32);
     for(let j=0;j<32;j++){
      const v=src[j^((flip&2)?14:0)];
      bytes[j]=(flip&1)?reverse[v]:v;
     }
     const key=bytes.join(',');
     if(!best||key<best.key)best={key,bytes,flip:flip<<14};
    }
    canonical.set(sourceKey,best);
   }
   if(!keys.has(best.key))keys.set(best.key,best.bytes);
   frequency.set(best.key,(frequency.get(best.key)??0)+1);local.set(best.key,(local.get(best.key)??0)+1);tiles.push(best);
  }
  return {f,tiles,family};
 });
 const stable=new Map();
 // Priority menus vary independent controls. Assign a shared tile slot to
 // mutually exclusive graphics; a tile keeps the same index across all
 // compatible states, so unchanged map regions remain byte-identical.
 for(const family of stableFamilies){
  const local=familyFrequency.get(family);if(!local)continue;
  const rows=all.filter(r=>r?.family===family),used=rows.map(()=>new Set()),occurs=new Map();
  rows.forEach((r,i)=>r.tiles.forEach(t=>{if(!occurs.has(t.key))occurs.set(t.key,[]);occurs.get(t.key).push(i);}));
  const positions=new Map(),slotPositions=[];
  for(const r of rows){
   for(let j=0;j<1792;j+=2){const v=r.f.tilemap[j]|r.f.tilemap[j+1]<<8,k=r.tiles[slotMap.get(v&1023)].key;
    if(!positions.has(k))positions.set(k,new Set());positions.get(k).add(j);
   }
  }
  const entries=[...local.keys()].sort((a,b)=>local.get(b)-local.get(a)||a.localeCompare(b)),index=new Map(),defaults=[];
  for(const k of entries){
   const locations=occurs.get(k);let slot=0;
   let best=-1;
   for(let candidate=0;candidate<=defaults.length;candidate++){
    if(locations.some(i=>used[i].has(candidate)))continue;
    let score=0;for(const pos of positions.get(k)??[])if(slotPositions[candidate]?.has(pos))score++;
    if(score>best){best=score;slot=candidate;}
   }
   if(!slotPositions[slot])slotPositions[slot]=new Set();
   for(const pos of positions.get(k)??[])slotPositions[slot].add(pos);
   index.set(k,slot);if(defaults[slot]===undefined)defaults[slot]=k;
   locations.forEach(i=>used[i].add(slot));
  }
  if(defaults.length>GRADE_TILE_SLOTS.length)continue;
  // A slot's variation partition describes which states share the same
  // pixels. Group slots with identical partitions so independent controls
  // do not multiply the number of distinct DMA reference blocks.
  const ids=new Map(entries.map((k,i)=>[k,i]));
  const vectors=defaults.map(k=>Array(rows.length).fill(ids.get(k)));
  rows.forEach((r,i)=>r.tiles.forEach(t=>{vectors[index.get(t.key)][i]=ids.get(t.key);}));
  const signatures=vectors.map(v=>{const ids=new Map();return v.map(k=>{if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}).join(',');});
  const original=defaults.map((_,i)=>i);
  const ordered=original.slice().sort((a,b)=>signatures[a].localeCompare(signatures[b])||a-b);
  const cost=order=>{const unique=new Set();for(let b=0;b<order.length;b+=32){const slots=order.slice(b,b+32);for(let i=0;i<rows.length;i++)unique.add(slots.map(j=>vectors[j][i]).join('|'));}return unique.size;};
  const order=cost(ordered)<cost(original)?ordered:original;
  const remap=new Map(order.map((old,i)=>[old,i]));
  for(const [k,i] of index)index.set(k,remap.get(i));
  const bytes=new Uint8Array(defaults.length*32);order.forEach((old,i)=>bytes.set(keys.get(defaults[old]),i*32));stable.set(family,{index,bytes,count:defaults.length});
 }
 const total=all.filter(Boolean).length,common=[...frequency.values()].filter(n=>n===total).length;
 return {common,frames:all.map((row,frameIndex)=>{
  if(!row)return null;const {f,tiles,family}=row,local=familyFrequency.get(family);
  const fixed=stable.get(family);
  if(fixed){
   const map=f.tilemap.slice(0,1792);
   for(let j=0;j<map.length;j+=2){const v=map[j]|map[j+1]<<8,t=tiles[slotMap.get(v&1023)],n=((v&0xfc00)^t.flip)|fixed.index.get(t.key);map.set(w(n),j);}
   const bytes=fixed.bytes.slice();for(const t of tiles)bytes.set(t.bytes,fixed.index.get(t.key)*32);
   return {map,bytes,count:fixed.count,palette:f.palette};
  }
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
 [0x2a0000,0x2a5000], // goalkeeper/statistics helpers (small tail only)
 [0x2c0000,0x2c4000], // close-up palettes, second bank
 [0x2c8000,0x2cc000], // close-up code and palette records
 [0x2d0000,0x2d5000], // after photo data
 [0x248000,0x24f000], // after shirt numbers
 [0x2d8000,0x2d8000], // relocated crest directory and other dynamic assets
]);
export function gradeFreeSpans(out,tailPadding=0x1000,atlasFallback=false){
 const free=[];
 for(let bank=0x3f0000;bank>=0x200000;bank-=0x8000){
  if(bank>=0x380000&&bank<0x3a0000)continue;
  const end=bank+0x8000;let last=end;
  while(last>bank&&(last>out.length||out[last-1]===255))last--;
  if(last===bank){free.push({start:bank,end});continue;}
  // The original high-bank policy remains; reclaim documented safe lower
  // tails too. Leave 4 KiB past the last occupied byte for padding/sentinels.
  const floor=(bank>=0x250000&&bank<0x2a0000?bank:null)??LOWER_TAIL_FLOORS.get(bank)??(bank>=0x2f0000?bank:null);
  if(floor===null)continue;
  const start=Math.max(floor,(last+tailPadding+1)&~1);
  if(end-start>=2048)free.push({start,end});
 }
 // Reuse only untouched gaps between fixed tables on the compact retry.
 if(tailPadding===0x400){
  for(const [start,end] of [[0x211800,0x214000],[0x22bc00,0x22e000],[0x248800,0x249000],[0x249000,0x24c000],[0x228000,0x22bc00]]){
   if(end<=out.length&&!out.subarray(start,end).some(x=>x!==255)&&
      !free.some(s=>s.start<end&&s.end>start))free.push({start,end});
  }
 }
 // Only use whole vacant intervals between tables on the final atlas pass.
 // Keep these out of later allocators, which see already packed graphics.
 if(atlasFallback){
  for(const [start,end] of [
   [0x202600,0x204000],[0x212c00,0x214000],[0x222800,0x224000],
   [0x238800,0x23a000],[0x241400,0x242000],[0x242400,0x243000],
   [0x243c00,0x245000],[0x24b400,0x24c000],[0x24d400,0x24e000],
   [0x2c1800,0x2c4000],[0x2d0000,0x2d2000],[0x300000,0x302000],
   [0x3e0800,0x3e3400],[0x3f0000,0x3f2000]
  ]){
   if(end<=out.length&&!free.some(s=>s.start<end&&s.end>start)&&
      out.subarray(start,end).every(v=>v===255))free.push({start,end});
  }
 }
 return free;
}
// Snes9x maps SRAM only below $8000 for 4 MiB LoROM. Use the upper
// halves only after all ZSNES-compatible layouts fail.
export function snes9xAtlasSpans(input){
 const spans=gradeFreeSpans(input,0x400,true);
 for(let start=0x380000;start<0x3a0000;start+=0x8000){
  const end=start+0x8000;
  if(input.subarray(start,end).every(v=>v===255))spans.push({start,end});
 }
 return spans;
}
export function allocateScene(input,frames,chunk,{extra=[],romSpace}={}){
 const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 const free=gradeFreeSpans(out),capacity=free.reduce((n,f)=>n+f.end-f.start,romSpace?.free??0);
 function alloc(bytes){
  const size=(bytes.length+1)&~1;
  const shared=romSpace?.take('Telas e menus',size,2);
  if(shared!=null){out.set(bytes,shared);return cpu(shared);}
  // Best fit avoids wasting the few large spans on small palette/tile data.
  let f=null;for(const span of free)if(span.end-span.start>=size&&(!f||span.end-span.start<f.end-f.start))f=span;
  if(!f)throw Error('Grade: espaço de ROM insuficiente para a composição completa.');
  const at=f.end-size;f.end=at;out.set(bytes,at);return cpu(at);
 }
 // Reserve a contiguous area for the NMI routine and input dispatches before
 // choosing a packing strategy; successful packing cannot fail on code later.
 const runtimeAt=alloc(new Uint8Array(6144).fill(255));
 let runtimePos=0;
 const allocRuntime=bytes=>{const size=(bytes.length+1)&~1;if(runtimePos+size>6144)throw Error('Grade: código excede reserva.');const address=runtimeAt+runtimePos,pc=((address>>16&127)*32768)+(address&32767);out.set(bytes,pc);runtimePos+=size;return address;};
 const table=new Uint8Array(Math.max(128,frames.length)*4),dictionary=new Map(),rows=[];
 const intern=bytes=>{const key=Array.from(bytes).join(',');if(!dictionary.has(key))dictionary.set(key,{bytes,address:0});return dictionary.get(key);};
 for(const [i,f] of frames.entries()){
  if(!f)continue;
  const n=Math.ceil(f.count/chunk),bytes=new Uint8Array(n*chunk*32);bytes.set(f.bytes);
  const row={i,patchCell:f.patchCell??0,map:intern(f.map.slice(0,STADIUM_MAP_SPLIT)),mapTail:intern(f.map.slice(STADIUM_MAP_SPLIT)),palette:intern(f.palette),tiles:[]};
  for(let j=0;j<n;j++)row.tiles.push(intern(bytes.slice(j*chunk*32,(j+1)*chunk*32)));
  rows.push(row);
 }
 // Place larger records first and deduplicate their exact bytes across the
 // entire atlas; no tile, map, text or palette is reduced or approximated.
 const extraRecords=extra.map(intern);
 const unique=[...dictionary.values()].sort((a,b)=>b.bytes.length-a.bytes.length);
 const required=6144+table.length+unique.reduce((n,x)=>n+((x.bytes.length+1)&~1),0)+rows.reduce((n,r)=>n+startRecord+r.tiles.length*4,0);
 if(required>capacity)throw Error('Grade: espaço de ROM insuficiente para a composição completa ('+required+' bytes de gráficos e código; '+capacity+' disponíveis).');
 // Frame records can themselves be large when using the single-tile fallback.
 // Allocate placeholders in the same size-sorted pass as the shared blocks.
 const placements=[...unique,...rows.map(r=>({bytes:new Uint8Array(startRecord+r.tiles.length*4),row:r})),{bytes:table,table:true}].sort((a,b)=>b.bytes.length-a.bytes.length);
 let tableAt;
 for(const entry of placements){entry.address=alloc(entry.bytes);if(entry.row)entry.row.address=entry.address;if(entry.table)tableAt=entry.address;}
 const pc=a=>((a>>16&127)*32768)+(a&32767);
 for(const r of rows){
  const record=[...l(r.map.address),0,...l(r.mapTail.address),0,...l(r.palette.address),0,...w(startRecord+r.tiles.length*4),...w(r.patchCell)];
  for(const tile of r.tiles)record.push(...l(tile.address),0);
  out.set(record,pc(r.address));table.set([...l(r.address),0],r.i*4);
 }
 out.set(table,pc(tableAt));
 return {out,alloc:allocRuntime,tableAt,capacity,required,extraAddresses:extraRecords.map(r=>r.address)};
}
async function prepareSceneGraphics(base,playerBase,project,options,gradeActive){
 const menus=activeMenuScenes(project.changes),stadium=stadiumSceneActive(project.changes),preMatch=preMatchSceneActive(project.changes),announcement=announcementSceneActive(project.changes),handicap=handicapSceneActive(project.changes),raw=gradeActive?gradeFrames(base,playerBase,project,options):[];
 const gradeCount=raw.length,introMask=competitionIntroMask(project.changes);if(introMask){competitionIntroFrames(project,options).forEach((f,i)=>{raw[i]=f;});menus.push(COMPETITION_INTRO_SCENE);}
 const menu=await menuFrames(project,options,base);menu.forEach((f,i)=>{raw[i]=f;});
 const families=[];
 if(gradeActive)deluxeGroupView(base,project).forEach((g,i)=>g.teams.forEach(t=>{families[t.projectSlot]=i+10;}));
 for(const m of menus)for(let i=0;i<m.count*(m.variants??1);i++)families[m.offset+i]=['options','rules','scenarios'].includes(m.id)?100+m.owner:m.owner;
 const stableFamilies=new Set([112,113]);
 // The compact format is mandatory for Rules/Options. Other menu families
 // can use the same shared slots in that case, but never the selection badge.
 if(menus.some(m=>m.id==='options'||m.id==='rules'))for(const m of menus)if(m.owner<10||m.owner===11||m.owner===12||m.owner===13)stableFamilies.add(['options','rules','scenarios'].includes(m.id)?100+m.owner:m.owner);
 const prepared=prepareGradePages(raw,families,gradeCount,stableFamilies),frames=prepared.frames;
 if(stadium){prepared.common=0;stadiumDesignFrames(base,project,options).forEach((f,i)=>{frames[i]=f;});menus.push(STADIUM_SCENE);}
 let headers=[];
 if(preMatch){prepared.common=0;const primary=prepareGradePages(preMatchRawFrames(project,options)).frames;preMatchVariants(primary,project).forEach((f,i)=>{frames[i]=f;});headers=compilePreMatchHeaders(base,project,options);menus.push(PREMATCH_SCENE);}
 let ann;
 const annHeaders=[],annMaps=[];
 if(announcement){
  prepared.common=0;ann=compileAnnouncementComposition(base,project,options);if(ann.tileCount>GRADE_TILE_SLOTS.length)throw Error('Anúncio: composição excede capacidade de tiles.');
  frames[ANNOUNCEMENT_SCENE.offset]=ann.staticRegion;menus.push(ANNOUNCEMENT_SCENE);
  for(const [i,g] of ann.groups.entries())for(const v of g.variants){
   const h=new Uint8Array(v.bytes.length+32);h.set(v.bytes);h.set(v.palette.slice(0,32),v.bytes.length);annHeaders.push(h);
   const m=v.map.slice();for(let j=0;j<m.length;j+=2){const n=m[j]|m[j+1]<<8,a=(n&0xfc00)|((n&1023)+g.offset);m.set(w(a),j);}annMaps.push(m);
  }
 }
 let hc;const hcHeaders=[],hcMaps=[],hcFaceHeaders=[];
 if(handicap){
  prepared.common=0;hc=compileHandicapComposition(base,project,options);frames[HANDICAP_SCENE.offset]=hc.staticRegion;menus.push(HANDICAP_SCENE);
  for(const g of hc.groups)for(const v of g.variants){const h=new Uint8Array(v.bytes.length+32);h.set(v.bytes);h.set(v.palette.slice(0,32),v.bytes.length);hcHeaders.push(h);
   const m=v.map.slice();if(!g.absoluteMap)for(let j=0;j<m.length;j+=2){const n=m[j]|m[j+1]<<8,a=(n&0xfc00)|((n&1023)+g.offset);m.set(w(a),j);}hcMaps.push(m);}
  for(const b of hc.faces.phases)for(let i=0;i<6;i++){const h=new Uint8Array(12*32+32);h.set(b.slice(i*12*32,(i+1)*12*32));hcFaceHeaders.push(h);}
  const marker=new Uint8Array(2*32);marker.set(hc.faces.markers);hcFaceHeaders.push(marker);
 }
 return {menus,stadium,preMatch,announcement,handicap,raw,gradeCount,introMask,prepared,frames,headers,ann,annHeaders,annMaps,hc,hcHeaders,hcMaps,hcFaceHeaders};
}
export async function applyDeluxeGradeScene(input,base,playerBase,project,options,gradeActive=true){
 // Only the live meter keeps the last rasterization. Always repack it against
 // the current ROM ranges, even when the visible graphics did not change.
 const cache=options?.spaceGraphics;
 let key;
 if(cache){
  const {openingMedia,openingStart,openingHidden,internalTitle,titleScreen,titleComposer,
   titlePresentation,japaneseAudio,sounds,shirtNumberColors,...visualInputs}=project.changes;
  key=JSON.stringify([gradeActive,visualInputs]);
 }
 const graphics=cache&&cache.key===key?cache.value:
  await prepareSceneGraphics(base,playerBase,project,options,gradeActive);
 if(cache){cache.key=key;cache.value=graphics;}
 const {menus,stadium,preMatch,announcement,handicap,raw,gradeCount,introMask,prepared,frames,headers,ann,annHeaders,annMaps,hc,hcHeaders,hcMaps,hcFaceHeaders}=graphics;
 let state,chunk,compact=false;
 const romSpace=options?.romSpace;
 const pack=n=>allocateScene(input,frames,n,{extra:headers.flat(),romSpace});
 for(const n of announcement||handicap||menus.some(m=>m.id==='options'||m.id==='rules')?[]:[8,4,2,1]){try{state=romSpace?romSpace.attempt(()=>pack(n)):pack(n);chunk=n;break;}catch(e){if(!/espaço de ROM/.test(e.message))throw e;}}
 if(!state){const packing={headerRecords:[...headers.flat(),...annHeaders,...hcHeaders,...hcFaceHeaders],extraRecords:[...annMaps,...hcMaps],runtimeReserve:(handicap?21504:announcement?14336:6144)+(menus.some(m=>['options','rules','scenarios'].includes(m.id))?2048:0)};
  state=allocateCompactScene(input,frames,gradeFreeSpans(input),{...packing,romSpace,retries:[
   ()=>gradeFreeSpans(input,0x400),()=>gradeFreeSpans(input,0x400,true),
   ()=>snes9xAtlasSpans(input)
  ]});
  chunk=1;compact=true;}
 const commonChunks=compact?0:Math.floor(prepared.common/chunk),commonOffset=startRecord+commonChunks*4,commonWords=commonChunks*chunk*16;
 const {out,alloc,tableAt}=state;
 const headerTables=headers.map((row,side)=>alloc(Uint8Array.from(state.extraAddresses.slice(side*row.length,(side+1)*row.length).flatMap(a=>[...l(a),0]))));
 const annTables=[];if(ann){let i=0;for(const g of ann.groups){const records=g.variants.flatMap(v=>{const h=state.extraAddresses[headers.flat().length+i],m=state.blobAddresses[i++];return [...l(h),0,...l(m),0,...w(v.count),0,0,0,0,0,0];});annTables.push(alloc(Uint8Array.from(records)));}}
 const hcTables=[];let hcFaceTable,hcMarkerAt;
 if(hc){let i=0;for(const g of hc.groups){const records=g.variants.flatMap(v=>{const h=state.extraAddresses[headers.flat().length+annHeaders.length+i],m=state.blobAddresses[annMaps.length+i++];return [...l(h),0,...l(m),0,...w(v.count),0,0,0,0,0,0];});hcTables.push(alloc(Uint8Array.from(records)));}
  const a=state.extraAddresses.slice(headers.flat().length+annHeaders.length+hcHeaders.length);hcFaceTable=alloc(Uint8Array.from(a.slice(0,-1).flatMap(v=>[...l(v),0])));hcMarkerAt=a.at(-1);
 }
 const zeroAt=alloc(Uint8Array.of(0,0));
 const hex555=s=>[1,3,5].reduce((n,at,i)=>n|(Math.round(parseInt(s.slice(at,at+2),16)*31/255)<<(i*5)),0);
 let badgeAt,colorAt;
 if(gradeActive){
  const p=effectiveDesign(project.changes,'05').palette,first=raw.find(Boolean).palette;
  const paletteIndex=color=>{const value=hex555(color);for(let i=1;i<16;i++)if((first[i*2]|first[i*2+1]<<8)===value)return i;return 1;};
  badgeAt=alloc(Uint8Array.from(GRADE_PARTICIPANTS.flatMap((_,i)=>Array.from(gradeBadgeTiles(i,paletteIndex(p.header),paletteIndex(p.title))))));
  colorAt=alloc(Uint8Array.from(GRADE_PARTICIPANTS.flatMap((_,i)=>w(hex555(gradeParticipantColor(p.background,i))))));
 }
 out[0x7fd6]=out[0x7fd6]===2?2:1;out[0x7fd8]=Math.max(out[0x7fd8],GRADE_SRAM_SIZE);
 const alternateFadeMenus=menus.filter(m=>m.fadeTask===0x86d7);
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
 if(alternateFadeMenus.length){cmp(0x86d7);c.branch(0xf0,'alternateFade');}
 cmp(0x86dd);c.branch(0xd0,'clearPending');lda(pending);
 for(const m of menus.filter(m=>!m.fadeTask)){cmp(m.owner);c.branch(0xf0,'menuEnter');}
 c.branch(0x80,'end');
 if(alternateFadeMenus.length){c.label('alternateFade');lda(pending);for(const m of alternateFadeMenus){cmp(m.owner);c.branch(0xf0,'menuEnter');}c.branch(0x80,'clearPending');}
 c.label('checkSetup');
 for(const m of menus){
  const skip='setupSkip'+m.owner;
  lda(0x7e153a);cmp(m.bank);c.branch(0xd0,skip);
  lda(0x7e1538);cmp(m.entry);c.branch(0xd0,skip);
  if(m.id==='04'&&m.context!=='friendly'){lda(0x7e1648);c.put(0x29,0,4);cmp(m.context==='tournament'?0x400:0);c.branch(0xd0,skip);}
  if(m.id==='competition-intro'){lda(0x7e1648);c.put(0x89,...w(introMask));c.branch(0xf0,skip);}
  if(m.id==='07'){lda(0x7e1542);cmp(8);c.branch(0xf0,'prematchCountOk');cmp(10);if(project.changes.championshipPots){c.branch(0xf0,'prematchCountOk');cmp(11);}c.branch(0xd0,skip);c.label('prematchCountOk');}
  set(pending,m.owner);c.branch(0x80,'end');c.label(skip);
 }
 c.label('clearPending');set(pending,0);c.branch(0x80,'end');
 c.label('gradeEnter');set(owner,5);c.branch(0x80,'enter');
 c.label('menuEnter');sta(owner);
 c.label('enter');set(pending,0);
 blank();backup(true);set(active,magic);set(shown,0xffff);set(target,0xffff);set(page,1);if(compact)set(inactiveKey,0xffff);
 c.branch(0x80,'idle');
 c.label('already');
 lda(0x7e153a);cmp(0x85);c.branch(0xd0,'activeNative');lda(0x7e1538);cmp(0x86dd);c.branch(0xf0,'continue');
 if(alternateFadeMenus.length){cmp(0x86d7);c.branch(0xd0,'notAlternateFade');lda(owner);for(const m of alternateFadeMenus){cmp(m.owner);c.branch(0xf0,'continue');}c.branch(0x80,'leave');c.label('notAlternateFade');}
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
 for(const m of menus){c.label('key'+m.owner);
  if(m.id==='competition-intro'){lda(0x7e1648);c.put(0x89,32,0);c.branch(0xf0,'introCup');c.put(0xa9,...w((m.offset+1)*2));c.branch(0x80,'keyReady');c.label('introCup').put(0xa9,...w(m.offset*2));c.branch(0x80,'keyReady');continue;}
  if(m.id==='options'){
   // Native ordinal × 40 + level × 8 + duration × 2 + sound.
   lda(0x7e1574);cmp(5);c.branch(0xb0,'display');c.put(0x0a,0x0a,0x0a);sta(wantedPlayer);c.put(0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e1f9c);c.put(0x29,7,0);cmp(5);c.branch(0xb0,'display');c.put(0x0a,0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e1f88);c.put(0x29,3,0,0x0a,0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e1f90);c.put(0x29,1,0,0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');continue;
  }
  if(m.id==='rules'){
   // Focus × 64 + four rule bits + native referee index. No native state writes.
   lda(0x7e1570);cmp(6);c.branch(0xb0,'display');for(let j=0;j<6;j++)c.put(0x0a);sta(wantedPlayer);
   for(const [a,shift] of [[0x7e1f98,5],[0x7e1f9a,4],[0x7e1f92,3],[0x7e1fe0,2]]){lda(a);c.put(0x29,1,0);for(let j=0;j<shift;j++)c.put(0x0a);c.put(0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);}
   lda(0x7e1fa0);c.put(0x29,3,0,0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');continue;
  }
  if(m.id==='09'||m.id==='06'){c.put(0xa9,...w(m.offset*2));c.branch(0x80,'keyReady');continue;}
  if(m.id==='07'){
   lda(0x7e1542);cmp(8);c.branch(0xd0,'prematchNotHalftime');
   lda(0x7e151c);cmp(8);c.branch(0xb0,'display');c.put(0x0a,0x0a,0x0a);sta(wantedPlayer);
   lda(0x7e151e);cmp(8);c.branch(0xb0,'display');c.put(0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(PREMATCH_HALFTIME_OFFSET*2));c.branch(0x80,'keyReady');
   c.label('prematchNotHalftime');
   if(project.changes.championshipPots){
    lda(0x7e1542);cmp(11);c.branch(0xd0,'prematchRegular');
    lda(0x7e151c);cmp(11);c.branch(0xb0,'display');sta(wantedPlayer);
    c.put(0x0a,0x18,0x6f,...l(wantedPlayer));sta(playerColor);
    lda(wantedPlayer);c.put(0x0a,0x0a,0x0a,0x18,0x6f,...l(playerColor));sta(wantedPlayer);
    lda(0x7e151e);cmp(11);c.branch(0xb0,'display');c.put(0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(PREMATCH_KNOCKOUT_OFFSET*2));c.branch(0x80,'keyReady');
    c.label('prematchRegular');
   }
   lda(0x7e151c);cmp(10);c.branch(0xb0,'display');c.put(0x0a);sta(wantedPlayer);c.put(0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e151e);cmp(10);c.branch(0xb0,'display');c.put(0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');continue;
  }
  if(m.id==='08'){
   lda(0x7e154c);cmp(8);c.branch(0xb0,'display');sta(wantedPlayer);
   c.put(0x0a,0x0a);sta(playerColor);c.put(0x0a,0x0a,0x0a,0x18,0x6f,...l(playerColor));sta(wantedPlayer);
   lda(0x7e151c);cmp(3);c.branch(0xb0,'display');c.put(0x0a,0x0a);sta(playerColor);c.put(0x0a,0x18,0x6f,...l(playerColor),0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e154e);cmp(3);c.branch(0xb0,'display');c.put(0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));sta(wantedPlayer);
   lda(0x7e1510);c.put(0x29,3,0,0x18,0x6f,...l(wantedPlayer),0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');continue;
  }lda(m.cursor);cmp(m.count);c.branch(0xb0,'display');
  if(m.context==='friendly'){
   // Native connected-controller count. Add 9 frames per connection count.
   lda(0x7e1560);cmp(1);c.branch(0x90,'friendlyOne');cmp(5);c.branch(0xb0,'friendlyOne');
   c.put(0x3a);sta(wantedPlayer);c.put(0x0a,0x0a,0x0a,0x18,0x6f,...l(wantedPlayer));c.branch(0x80,'friendlyVariant');
   c.label('friendlyOne').put(0xa9,0,0);c.label('friendlyVariant').put(0x18,0x6f,...l(m.cursor));
  }
  c.put(0x0a,0x18,0x69,...w(m.offset*2));c.branch(0x80,'keyReady');}
 c.label('keyReady');c.put(0xcf,...l(shown)).branch(0xf0,'display');
 sta(target);c.put(0x0a,0xaa,0xbf,...l(tableAt+2));sta(bank);c.put(0xbf,...l(tableAt));sta(ptr);
 if(compact){
  set(offset,0);c.put(0xa9,0x10,0x1f,0x5b,0xa0,4,0,0xb7,2);sta(limit);
  set(inactiveCount,0);lda(inactiveKey);cmp(0xffff);c.branch(0xf0,'inactiveReady');
  c.put(0x0a,0xaa,0xbf,...l(tableAt+2));sta(inactiveBank);c.put(0xbf,...l(tableAt));sta(inactivePtr);c.put(0xa0,4,0,0xb7,0x24);sta(inactiveCount);c.label('inactiveReady');
 }
 else{set(offset,startRecord);lda(shown);cmp(0xffff);c.branch(0xf0,'offsetReady');set(offset,commonOffset);c.label('offsetReady');c.put(0xa9,0x10,0x1f,0x5b,0xa0,12,0,0xb7,2);sta(limit);}
 lda(page);cmp(0);c.branch(0xf0,'destB');set(dest,GRADE_PAGES[0].tiles);c.branch(0x80,'destReady');
 c.label('destB');set(dest,GRADE_PAGES[1].tiles);c.label('destReady');
 const source=(size,dp=2)=>{c.put(0xb7,dp);sta(0x004302);c.put(0xc8,0xc8,0xe2,0x20,0xb7,dp,0x8f,...l(0x004304),0xc2,0x20,0xc8,0xc8);set(0x004305,size);dma();};
 // Convert the compact tile index into a LoROM address. A is 16 bits;
 // X is scratch, Y is untouched, and the destination advances via DMA.
 const compactTile=(fixedSize=true)=>{
  c.put(0xaa,0x29,0xff,0x03,0x0a,0x0a,0x0a,0x0a,0x0a,0x09,0,0x80);sta(0x004302);
  c.put(0x8a,0xeb,0x4a,0x4a,0x29,0x3f,0,0x09,0xc0,0,0xe2,0x20,0x8f,...l(0x004304),0xc2,0x20);if(fixedSize)set(0x004305,32);dma();
 };
 const compactRef=(low,high,reg=false)=>{
  c.put(0xaa,0x29,0xff,0x01,0x0a,0x0a,0x0a,0x0a,0x0a,0x0a,0x09,0,0x80);sta(low);
  c.put(0x8a,0xeb,0x4a,0x29,0x3f,0,0x09,0xc0,0);if(reg)c.put(0xe2,0x20);sta(high);if(reg)c.put(0xc2,0x20);
 };
 if(compact){
  c.label('continue');lda(target);cmp(0xffff);c.branch(0xf0,'display');c.put(0xa9,0x10,0x1f,0x5b);
  lda(offset);c.put(0xcf,...l(limit)).branch(0xb0,'compactMaps');
  set(stop,32);lda(shown);cmp(0xffff);c.branch(0xd0,'compactBatch');blank();set(stop,0xffff);
  c.label('compactBatch');lda(forcePlayer);c.put(0x48);lda(inactiveKey);c.put(0x48);reg8(0x002115,0x80);lda(offset);c.put(0x0a,0x0a,0x0a,0x0a,0x18,0x6f,...l(dest));sta(0x002116);set(0x004300,0x1801);
  c.label('compactTiles');
  lda(offset);c.put(0x4a,0x4a,0x4a,0x4a,0x29,0xfe,0xff,0x18,0x69,...w(COMPACT_RECORD_TILES),0xa8,0xb7,2);sta(wantedPlayer);
  // A 32-tile block can stay untouched when its pointer is identical in
  // the inactive page. Never skip beyond the old frame's valid tile count.
  lda(offset);c.put(0x29,0xe0,0xff,0x18,0x69,32,0,0xcf,...l(inactiveCount)).branch(0x90,'compactCompare').branch(0xf0,'compactCompare').branch(0x80,'compactNeedTile');
  c.label('compactCompare').put(0xb7,0x24,0xcf,...l(wantedPlayer)).branch(0xd0,'compactNeedTile');
  lda(offset);c.put(0x29,0xe0,0xff,0x18,0x69,32,0,0xcf,...l(limit)).branch(0x90,'compactSkip');lda(limit);sta(offset);c.branch(0x80,'compactDone');
  c.label('compactSkip');sta(offset);c.put(0x0a,0x0a,0x0a,0x0a,0x18,0x6f,...l(dest));sta(0x002116);c.branch(0x80,'compactTiles');
  c.label('compactNeedTile');lda(shown);cmp(0xffff);c.branch(0xf0,'compactDMA');vblankGuard('compactTile',248,'compactDone');c.label('compactDMA');lda(wantedPlayer);compactRef(wantedPlayer,forcePlayer);
  // Coalesce adjacent physical tiles within one reference block, bounded
  // to eight tiles and one LoROM bank. No extra transfer table is needed.
  lda(offset);sta(playerColor);c.put(0x29,31,0,0x0a,0xa8,0xb7,0x1a,0x48,0xaa);
  c.label('compactRunTile');lda(offset);c.put(0x1a);sta(offset);c.put(0xcf,...l(limit)).branch(0xf0,'compactRunEnd');
  c.put(0x38,0xef,...l(playerColor));cmp(8);c.branch(0xb0,'compactRunEnd');
  c.put(0xc8,0xc8,0xc0,64,0).branch(0xb0,'compactRunEnd');
  c.put(0xe8,0x8a,0x29,0xff,3).branch(0xf0,'compactRunEnd');
  c.put(0xb7,0x1a);sta(inactiveKey);c.put(0xe4,0x20).branch(0xf0,'compactRunTile');
  c.label('compactRunEnd');lda(offset);c.put(0x38,0xef,...l(playerColor),0x0a,0x0a,0x0a,0x0a,0x0a);sta(0x004305);c.put(0x68);compactTile(false);
  lda(offset);c.put(0xcf,...l(limit)).branch(0xf0,'compactDone');lda(stop);c.put(0x3a);sta(stop);c.branch(0xd0,'compactTiles');
  c.label('compactDone').put(0x68);sta(inactiveKey);c.put(0x68);sta(forcePlayer);lda(shown);cmp(0xffff);c.branch(0xf0,'compactMaps');c.branch(0x80,'display');
  // Upload the map to the invisible page incrementally too. The final
  // commit needs only the palette and register switch, fitting late vblank.
  c.label('compactMaps');lda(limit);c.put(0x18,0x69,...w(COMPACT_MAP_ROWS));sta(stop);lda(offset);c.put(0xcf,...l(stop)).branch(0xb0,'commit');
  reg8(0x002115,0x80);lda(offset);c.put(0x38,0xef,...l(limit));for(let n=1;n<COMPACT_MAP_CHUNK/2;n*=2)c.put(0x0a);sta(wantedPlayer);
  lda(page);cmp(0);c.branch(0xf0,'compactMapB');c.put(0xa9,...w(GRADE_PAGES[0].map)).branch(0x80,'compactMapDest');c.label('compactMapB').put(0xa9,...w(GRADE_PAGES[1].map));
  c.label('compactMapDest').put(0x18,0x6f,...l(wantedPlayer));sta(0x002116);set(0x004300,0x1801);
  c.label('compactMapLoop');lda(shown);cmp(0xffff);c.branch(0xf0,'compactMapDMA');vblankGuard('compactMap',251,'display');c.label('compactMapDMA');
  // Locate this row in the shared top/bottom map reference list. The inactive
  // tile pointer is no longer needed once map upload starts.
  lda(offset);c.put(0x38,0xef,...l(limit));cmp(COMPACT_MAP_ROWS/2);c.branch(0x90,'compactMapTop');
  c.put(0xe9,...w(COMPACT_MAP_ROWS/2),0xa0,...w(COMPACT_RECORD_MAP+4));c.branch(0x80,'compactMapList');
  c.label('compactMapTop').put(0xa0,...w(COMPACT_RECORD_MAP));
  c.label('compactMapList').put(0x0a,0x48,0xb7,2);sta(inactivePtr);c.put(0xc8,0xc8,0xb7,2);sta(inactiveBank);
  c.put(0x68,0xa8,0xb7,0x24);compactRef(0x004302,0x004304,true);set(0x004305,COMPACT_MAP_CHUNK);dma();
  lda(offset);c.put(0x1a);sta(offset);c.put(0xcf,...l(stop)).branch(0x90,'compactMapLoop');c.branch(0x80,'commit');
 }else{
  lda(shown);cmp(0xffff);c.branch(0xf0,'continue');lda(dest);c.put(0x18,0x69,...w(commonWords));sta(dest);
  c.label('continue');lda(target);cmp(0xffff);c.branch(0xf0,'display');
  c.put(0xa9,0x10,0x1f,0x5b);
  lda(offset);c.put(0xcf,...l(limit)).branch(0xf0,'commit');
  c.put(0x18,0x69,...w(32*4));sta(stop);lda(shown);cmp(0xffff);c.branch(0xd0,'batch');lda(limit);sta(stop);
  c.label('batch');reg8(0x002115,0x80);lda(dest);sta(0x002116);set(0x004300,0x1801);
  lda(offset);c.put(0xa8);
  c.label('tiles');lda(shown);cmp(0xffff);c.branch(0xf0,'tileDMA');vblankGuard('tile',252,'batchDone');c.label('tileDMA');source(chunk*32);c.put(0x98);c.put(0xcf,...l(limit)).branch(0xf0,'batchDone');c.put(0xcf,...l(stop)).branch(0x90,'tiles');
  c.label('batchDone');c.put(0x98,0x38,0xef,...l(offset),0x0a,0x0a);for(let mul=1;mul<chunk;mul*=2)c.put(0x0a);c.put(0x18,0x6f,...l(dest));sta(dest);c.put(0x98);sta(offset);
  lda(shown);cmp(0xffff);c.branch(0xf0,'commit');c.branch(0x80,'display');
 }
 // Map and palette are committed atomically on a separate vblank.
 c.label('commit');
 if(compact){
  lda(shown);cmp(0xffff);c.branch(0xd0,'compactMirrorReady');lda(inactiveKey);cmp(0xffff);c.branch(0xd0,'compactMirrorReady');
  lda(target);sta(inactiveKey);lda(page);c.put(0x49,1,0);sta(page);cmp(0);c.branch(0xf0,'compactMirrorB');set(dest,GRADE_PAGES[0].tiles);c.branch(0x80,'compactMirrorStart');
  c.label('compactMirrorB');set(dest,GRADE_PAGES[1].tiles);c.label('compactMirrorStart');set(offset,0);c.branch(0x80,'continue');
  c.label('compactMirrorReady');
 }
 lda(shown);cmp(0xffff);c.branch(0xf0,'commitDMA');vblankGuard('commit',compact?249:238,'display');c.label('commitDMA');reg8(0x002115,0x80);if(commonChunks){lda(shown);cmp(0xffff);c.branch(0xd0,'commonReady');set(0x002116,GRADE_PAGES[1].tiles);set(0x004300,0x1801);c.put(0xa0,...w(startRecord)).label('commonCopy');source(chunk*32);c.put(0xc0,...w(commonOffset)).branch(0x90,'commonCopy');c.label('commonReady');}lda(page);cmp(0);c.branch(0xf0,'mapB');set(0x002116,GRADE_PAGES[0].map);c.branch(0x80,'mapTransfer');
 c.label('mapB');set(0x002116,GRADE_PAGES[1].map);
 c.label('mapTransfer');set(0x004300,0x1801);
 if(!compact){c.put(0xa0,0,0);source(STADIUM_MAP_SPLIT);source(1792-STADIUM_MAP_SPLIT);}
 if(preMatch){
  lda(owner);cmp(PREMATCH_SCENE.owner);c.branch(0xd0,'markerDone');
  if(compact){lda(bank);c.put(0xeb,0x29,0xff,0,0x0a,0xaa,0xbf,...l(state.patchTableAt));}else c.put(0xa0,14,0,0xb7,2);sta(wantedPlayer);lda(page);cmp(0);c.branch(0xf0,'markerB');
  c.put(0xa9,...w(GRADE_PAGES[0].map));c.branch(0x80,'markerWrite');c.label('markerB').put(0xa9,...w(GRADE_PAGES[1].map));
  c.label('markerWrite').put(0x18,0x6f,...l(wantedPlayer));sta(0x002116);set(0x002118,PREMATCH_MARKER_TILE);c.label('markerDone');
 }
 set(0x004300,0x2200);reg8(0x002121,0);c.put(0xa0,compact?0:8,0);
 if(preMatch){
  lda(owner);cmp(PREMATCH_SCENE.owner);c.branch(0xd0,'normalPalette');source(32);lda(shown);cmp(0xffff);c.branch(0xd0,'paletteDone');
  for(const [side,table] of headerTables.entries()){
   lda(side?0x7e0ea0:0x7e0da0);cmp(headers[side].length*2);c.branch(0x90,'headerSlot'+side);c.put(0xa9,0,0);c.label('headerSlot'+side).put(0x0a,0xaa);
   if(compact){
    c.put(0xbf,...l(table));sta(wantedPlayer);c.put(0xbf,...l(table+2));sta(forcePlayer);
    for(const [pi,p] of GRADE_PAGES.entries()){
     set(0x002116,p.tiles+(TEAM_HEADER_FIRST+side*TEAM_HEADER_TILES)*16);set(0x004300,0x1801);
     c.put(0xa0,4,0).label('compactHeader'+side+'_'+pi).put(0xb7,0x1a);compactTile();
     c.put(0xc8,0xc8,0xc0,...w(4+TEAM_HEADER_TILES*2)).branch(0x90,'compactHeader'+side+'_'+pi);
    }
    set(0x004300,0x2200);reg8(0x002121,(side+1)*16);c.put(0xa0,0,0);source(32,0x1a);
   }else{
    c.put(0xbf,...l(table));sta(wantedPlayer);c.put(0xe2,0x20,0xbf,...l(table+2),0x8f,...l(0x004304),0xc2,0x20);
    for(const p of GRADE_PAGES){set(0x002116,p.tiles+(TEAM_HEADER_FIRST+side*TEAM_HEADER_TILES)*16);set(0x004300,0x1801);lda(wantedPlayer);sta(0x004302);set(0x004305,TEAM_HEADER_BYTES);dma();}
    set(0x004300,0x2200);reg8(0x002121,(side+1)*16);lda(wantedPlayer);c.put(0x18,0x69,...w(TEAM_HEADER_BYTES));sta(0x004302);set(0x004305,32);dma();
   }
  }
  c.branch(0x80,'paletteDone');c.label('normalPalette');source(256);c.label('paletteDone');
 }else source(256);

 if(ann){
  lda(owner);cmp(ANNOUNCEMENT_SCENE.owner);c.branch(0xd0,'annDone');blank();
  // Native resolved fields are sampled once on entry. The game still owns
  // all confirmation and cancellation. No changes to its match settings.
  const native=[0x7e0da0,0x7e0ea0,0x7e154c,0x7e154e,0x7e1e58,0x7e1e5a,0x7e1550,0x7e1550];
  for(const [i,g] of ann.groups.entries()){
   const table=annTables[i];lda(native[i]);if(i<2)c.put(0x4a);if(i===4){sta(wantedPlayer);lda(0x7ed854);cmp(0);c.branch(0xf0,'annRef');c.put(0xa9,3,0).branch(0x80,'annRefReady');c.label('annRef');lda(wantedPlayer);c.label('annRefReady');}
   cmp(g.variants.length);c.branch(0x90,'annValid'+i);c.put(0xa9,0,0);c.label('annValid'+i).put(0x0a,0x0a,0x0a,0x0a,0xaa);
   c.put(0xbf,...l(table));sta(wantedPlayer);c.put(0xbf,...l(table+2));sta(forcePlayer);
   c.put(0xbf,...l(table+4));sta(inactivePtr);c.put(0xbf,...l(table+6));sta(inactiveBank);
   c.put(0xbf,...l(table+8),0x0a,0x18,0x69,4,0);sta(inactiveCount);
   lda(page);cmp(0);c.branch(0xf0,'annTileB'+i);set(0x002116,GRADE_PAGES[0].tiles+g.offset*16);c.branch(0x80,'annTileDest'+i);
   c.label('annTileB'+i);set(0x002116,GRADE_PAGES[1].tiles+g.offset*16);c.label('annTileDest'+i);set(0x004300,0x1801);
   c.put(0xa0,4,0).label('annTileLoop'+i).put(0xb7,0x1a);compactTile();
   c.put(0xc8,0xc8,0x98,0xcf,...l(inactiveCount)).branch(0x90,'annTileLoop'+i);
   if(i<2){set(0x004300,0x2200);reg8(0x002121,(i+1)*16);c.put(0xa0,0,0);source(32,0x1a);}
   // Upload each independent map row at its native stride.
   lda(page);cmp(0);c.branch(0xf0,'annMapB'+i);c.put(0xa9,...w(GRADE_PAGES[0].map)).branch(0x80,'annMapBase'+i);c.label('annMapB'+i).put(0xa9,...w(GRADE_PAGES[1].map));c.label('annMapBase'+i).put(0x18,0x69,...w(g.y/8*32+g.x/8));sta(wantedPlayer);
   set(0x004300,0x1801);c.put(0xa2,...w(g.h/8));c.label('annMapLoop'+i);
   lda(wantedPlayer);sta(0x002116);c.put(0x18,0x69,32,0);sta(wantedPlayer);
   lda(inactivePtr);sta(0x004302);c.put(0x18,0x69,...w(g.w/4));sta(inactivePtr);
   lda(inactiveBank);c.put(0xe2,0x20,0x8f,...l(0x004304),0xc2,0x20);set(0x004305,g.w/4);dma();c.put(0xca).branch(0xd0,'annMapLoop'+i);
  }
  c.label('annDone');
 }
 if(hc){lda(owner);cmp(HANDICAP_SCENE.owner);c.branch(0xd0,'handicapCommitDone');blank();c.branch(0x80,'handicapUpdate');c.label('handicapCommitDone');}
 if(compact){lda(shown);cmp(0xffff);c.branch(0xf0,'compactFirstShown');sta(inactiveKey);c.label('compactFirstShown');}
 lda(page);c.put(0x49,1,0);sta(page);lda(target);sta(shown);set(target,0xffff);
 if(gradeActive){if(hc){lda(owner);cmp(HANDICAP_SCENE.owner);c.branch(0xf0,'hcKeepAnim');}set(shownPlayer,0xffff);set(forcePlayer,1);if(hc)c.label('hcKeepAnim');}

 c.label('display');lda(shown);cmp(0xffff);c.branch(0xf0,'end');
 if(hc){lda(owner);cmp(HANDICAP_SCENE.owner);c.branch(0xd0,'handicapDisplayDone');vblankGuard('handicapLive',247,'handicapDisplayDone');c.branch(0x80,'handicapUpdate');c.label('handicapDisplayDone');}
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

 if(hc){
  c.label('handicapUpdate').put(0xa9,0x10,0x1f,0x5b);reg8(0x002115,0x80);
  const caches=[ptr,bank,offset,limit,stop,dest,inactiveKey,playerColor];
  const isLive=(yes,no)=>{lda(target);cmp(0xffff);c.branch(0xf0,yes);c.branch(0x80,no);};
  const regionPage=(name,baseA,baseB,baseOffset=0)=>{
   isLive(name+'Live',name+'Init');c.label(name+'Live');lda(page);c.put(0x49,1,0).branch(0x80,name+'Ready');c.label(name+'Init');lda(page);
   c.label(name+'Ready');cmp(0);c.branch(0xf0,name+'B');c.put(0xa9,...w(baseA+baseOffset)).branch(0x80,name+'End');c.label(name+'B').put(0xa9,...w(baseB+baseOffset));c.label(name+'End');
  };
  const tileLoop=(name,count)=>{
   set(0x004300,0x1801);c.put(0xa0,4,0).label(name).put(0xb7,0x1a);compactTile();
   c.put(0xc8,0xc8);if(typeof count==='number'){c.put(0xc0,...w(4+count*2));}else{c.put(0x98,0xcf,...l(inactiveCount));}c.branch(0x90,name);
  };
  const stateIndex=i=>{
   if(i<2){lda(i?0x7e0ea0:0x7e0da0);c.put(0x4a);return;}
   if(i===2){lda(0x7e152a);c.put(0x29,1,0);return;}
   if(i===3){lda(0x7e151c);cmp(0);c.branch(0xf0,'hcFocusYes');lda(0x7e151e);cmp(0);c.branch(0xf0,'hcFocusYes');c.put(0xa9,0,0).branch(0x80,'hcFocusEnd');c.label('hcFocusYes').put(0xa9,1,0);c.label('hcFocusEnd');return;}
   if(i===4||i===5){lda(i===4?0x7e156c:0x7e156e);return;}
   const side=i%2,row=i<8?1:2;lda((i<8?0x7e1570:0x7e1574)+side*2);if(i<8)c.put(0x38,0xe9,6,0);sta(wantedPlayer);lda(side?0x7e151e:0x7e151c);cmp(row);c.branch(0xd0,'hcNormal'+i);lda(wantedPlayer);c.put(0x18,0x69,5,0).branch(0x80,'hcIndex'+i);c.label('hcNormal'+i);lda(wantedPlayer);c.label('hcIndex'+i);
  };
  // On entry, populate every region before unblanking. During navigation,
  // update at most one changed region per vblank, so no original screen
  // can flash and native input handling remains untouched.
  for(const [i,g] of hc.groups.entries()){
   if(i<2){lda(target);cmp(0xffff);c.branch(0xf0,'hcSkip'+i);}
   stateIndex(i);cmp(g.variants.length);c.branch(0x90,'hcValid'+i);c.put(0xa9,0,0);c.label('hcValid'+i);sta(wantedPlayer);
   if(i>=2){lda(target);cmp(0xffff);c.branch(0xd0,'hcLoad'+i);lda(wantedPlayer);c.put(0xcf,...l(caches[i-2])).branch(0xf0,'hcSkip'+i);c.label('hcLoad'+i);lda(wantedPlayer);sta(caches[i-2]);}
   lda(wantedPlayer);c.put(0x0a,0x0a,0x0a,0x0a,0xaa);const table=hcTables[i];
   c.put(0xbf,...l(table));sta(wantedPlayer);c.put(0xbf,...l(table+2));sta(forcePlayer);
   c.put(0xbf,...l(table+4));sta(inactivePtr);c.put(0xbf,...l(table+6));sta(inactiveBank);
   if(g.slots){c.put(0xbf,...l(table+8),0x0a,0x18,0x69,4,0);sta(inactiveCount);regionPage('hcTile'+i,GRADE_PAGES[0].tiles,GRADE_PAGES[1].tiles,g.offset*16);sta(0x002116);tileLoop('hcTileLoop'+i,'variable');}
   if(i<2){set(0x004300,0x2200);reg8(0x002121,(i+1)*16);c.put(0xa0,0,0);source(32,0x1a);}
   regionPage('hcMap'+i,GRADE_PAGES[0].map,GRADE_PAGES[1].map,g.y/8*32+g.x/8);sta(wantedPlayer);
   set(0x004300,0x1801);c.put(0xa2,...w(g.h/8));c.label('hcMapLoop'+i);
   lda(wantedPlayer);sta(0x002116);c.put(0x18,0x69,32,0);sta(wantedPlayer);
   lda(inactivePtr);sta(0x004302);c.put(0x18,0x69,...w(g.w/4));sta(inactivePtr);
   lda(inactiveBank);c.put(0xe2,0x20,0x8f,...l(0x004304),0xc2,0x20);set(0x004305,g.w/4);dma();c.put(0xca).branch(0xd0,'hcMapLoop'+i);
   lda(target);cmp(0xffff);c.branch(0xf0,'handicapDisplayDone');c.label('hcSkip'+i);
  }
  // Tiles are updated face by face, not by replacing the screen. The next
  // animation frame becomes visible progressively over six vblanks.
  lda(target);cmp(0xffff);c.branch(0xf0,'hcAnimation');
  for(let i=0;i<6;i++){
   c.put(0xaf,...l(hcFaceTable+i*4));sta(wantedPlayer);c.put(0xaf,...l(hcFaceTable+i*4+2));sta(forcePlayer);regionPage('hcInitFace'+i,GRADE_PAGES[0].tiles,GRADE_PAGES[1].tiles,(hc.faceOffset+i*12)*16);sta(0x002116);tileLoop('hcInitFaceLoop'+i,12);
  }
  set(wantedPlayer,hcMarkerAt&65535);set(forcePlayer,hcMarkerAt>>>16);regionPage('hcMarker',GRADE_PAGES[0].tiles,GRADE_PAGES[1].tiles,(hc.faceOffset+72)*16);sta(0x002116);tileLoop('hcMarkerLoop',1);
  set(shownPlayer,6);c.branch(0x80,'handicapCommitDone');
  c.label('hcAnimation');lda(shownPlayer);cmp(72);c.branch(0x90,'hcAnimOK');c.put(0xa9,0,0);c.label('hcAnimOK');sta(shownPlayer);c.put(0x0a,0x0a,0xaa);
  c.put(0xbf,...l(hcFaceTable));sta(wantedPlayer);c.put(0xbf,...l(hcFaceTable+2));sta(forcePlayer);
  // Compute face ordinal modulo six (at most eleven iterations).
  lda(shownPlayer);c.label('hcModulo');cmp(6);c.branch(0x90,'hcModuloDone');c.put(0x38,0xe9,6,0).branch(0x80,'hcModulo');c.label('hcModuloDone').put(0x0a);sta(inactiveCount);c.put(0x0a,0x18,0x6f,...l(inactiveCount),0x0a,0x0a,0x0a,0x0a,0x0a);sta(inactiveCount);
  regionPage('hcAnimatedFace',GRADE_PAGES[0].tiles,GRADE_PAGES[1].tiles,hc.faceOffset*16);c.put(0x18,0x6f,...l(inactiveCount));sta(0x002116);tileLoop('hcAnimatedLoop',12);lda(shownPlayer);c.put(0x1a);sta(shownPlayer);c.branch(0x80,'handicapDisplayDone');
 }
 c.label('leave');blank();set(0x7e1ea0,0);backup(false);for(const p of GRADE_PAGES){set(0x002116,p.map);set(0x004300,0x1809);set(0x004302,zeroAt&65535);reg8(0x004304,zeroAt>>16);set(0x004305,2048);dma();}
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
 for(const m of menus.filter(m=>m.context==='friendly'||m.fadeCall!==undefined)){
  const at=(m.bank&127)*0x8000+((m.fadeCall??0xca3e)&32767),entry=m.fadeEntry??0x858670,expected=[0x22,...l(entry)];
  if(expected.some((v,i)=>out[at+i]!==v))throw Error('Entrada incompatível na tela '+m.id+'.');
  const stub=Uint8Array.from([0x08,0xc2,0x20,0x48,...(m.id==='competition-intro'?[0xaf,...l(0x7e1648),0x89,...w(introMask),0xf0,7]:[]),...(m.id==='07'?[0xaf,...l(0x7e1542),0xc9,8,0,...(project.changes.championshipPots?[0xf0,10,0xc9,10,0,0xf0,5,0xc9,11,0,0xd0,7]:[0xf0,5,0xc9,10,0,0xd0,7])]:[]),0xa9,...w(m.owner),0x8f,...l(pending),0x68,0x28,0x5c,...l(entry)]);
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
 // Scenario selection: only intercept directional input. The native
 // confirmation, cancellation, scenario launch and exit remain unchanged.
 for(const m of menus.filter(m=>m.id==='scenarios')){
  const layout=effectiveDesign(project.changes,m.id).layout;
  const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  const table=alloc(Uint8Array.from(keys.flatMap(key=>Array.from({length:16},(_,i)=>i<13?nextDesignSelection(m.id,layout,13,i,key):i)).flatMap(w)));
  const columns=alloc(Uint8Array.from(Array.from({length:13},(_,i)=>i===12?0:i%3).flatMap(w)));
  const n=new Code();
  n.put(0x22,...l(0x858115),0xe0,8,0).branch(0x90,'done');
  n.put(0xe0,16,0).branch(0xb0,'done');
  n.put(0x48,0x8a,0x38,0xe9,8,0,0x0a,0x0a,0x0a,0x0a,0x48);
  n.put(0xaf,...l(m.cursor),0x0a,0x18,0x63,1,0xaa,0xbf,...l(table),0x8f,...l(m.cursor),0x0a,0xaa,0xbf,...l(columns),0x8f,...l(0x7e156a));
  n.put(0x68,0x68,0xa2,16,0);n.label('done').put(0x6b);
  const pc=0x5211e;
  if([0x22,...l(0x858115)].some((v,i)=>out[pc+i]!==v))throw Error('Entrada incompatível no menu Cenários.');
  out.set([0x22,...l(alloc(n.finish()))],pc);
 }
 // Friendly distribution and pre-match have their own native input
 // dispatchers. Preserve confirm/cancel and locked controllers, but replace
 // directional actions with the exact row/column geometry of the preview.
 const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 for(const m of menus.filter(m=>m.context==='friendly'||m.id==='07'&&effectiveDesign(project.changes,'07').layout==='duas-colunas')){
  const friendly=m.context==='friendly',count=friendly?9:10;
  const input=friendly?0x858153:0x858151,pc=(m.bank&127)*0x8000+((friendly?0xca7e:0xbe5f)&32767);
  const table=alloc(Uint8Array.from(keys.flatMap(key=>Array.from({length:16},(_,i)=>i<count?(friendly?friendlyControlNavigation(i,key):gridNavigation(count,2,i,key)):i)).flatMap(w)));
  const halftimeTable=!friendly?alloc(Uint8Array.from(keys.flatMap(key=>Array.from({length:16},(_,i)=>i<8?gridNavigation(8,2,i,key):i)).flatMap(w))):null;
  const knockoutTable=!friendly&&project.changes.championshipPots?alloc(Uint8Array.from(keys.flatMap(key=>Array.from({length:16},(_,i)=>i<11?gridNavigation(11,2,i,key):i)).flatMap(w))):null;
  const n=new Code();
  n.put(0x22,...l(input),0xe0,12,0).branch(0x90,'done');
  n.put(0xe0,20,0).branch(0xb0,'done');
  // The pre-match native routine also serves training and scenario menus.
  // Only intercept when our two-column composition owns the display.
  n.put(0x48,0xaf,...l(active),0xc9,...w(magic)).branch(0xd0,'native');
  n.put(0xaf,...l(owner),0xc9,...w(m.owner)).branch(0xd0,'native');
  n.put(0x68,0x48,0x8a,0x38,0xe9,12,0,0x0a,0x0a,0x0a,0x0a,0x48);
  if(!friendly){
   // $1522 is the port ordinal; $146a is the native confirmed-port mask.
   n.put(0xa5,0x22,0x0a,0xaa,0xad,0x6a,0x14,0x3f,...l(0x81810a)).branch(0xd0,'locked');
   if(knockoutTable){n.put(0xb5,0x1c,0xc9,11,0).branch(0xb0,'locked');}
   else n.put(0xb5,0x1c,0xc9,count,0).branch(0xb0,'locked');
  }else n.put(0xa5,0x1c);
  n.put(0x0a,0x18,0x63,1,0xaa);
  if(halftimeTable){n.put(0xaf,...l(0x7e1542),0xc9,8,0).branch(0xd0,'notHalftimeDirections');n.put(0xbf,...l(halftimeTable)).branch(0x80,'directionReady');n.label('notHalftimeDirections');}
  if(knockoutTable){n.put(0xaf,...l(0x7e1542),0xc9,11,0).branch(0xd0,'regularDirections');n.put(0xbf,...l(knockoutTable)).branch(0x80,'directionReady');n.label('regularDirections');}
  n.put(0xbf,...l(table));if(halftimeTable)n.label('directionReady');n.put(0x48);
  if(!friendly)n.put(0xa5,0x22,0x0a,0xaa,0x68,0x95,0x1c);
  else n.put(0x68,0x85,0x1c);
  n.put(0x22,...l(0x85804b));
  n.label('locked').put(0x68,0x68,0xa2,8,0,0x6b);
  n.label('native').put(0x68);n.label('done').put(0x6b);
  if([0x22,...l(input)].some((v,i)=>out[pc+i]!==v))throw Error('Entrada incompatível na navegação '+m.id+'.');
  out.set([0x22,...l(alloc(n.finish()))],pc);
 }
 return out;
}
