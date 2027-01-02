// Lossless scene atlas. Store each 4bpp tile once across the screen set,
// plus a dictionary of shared groups of tile references. Physical addressing
// uses the 32-byte alignment of SNES 4bpp tiles.
export const COMPACT_TILE_BYTES=32;
export const COMPACT_BLOCK_TILES=16;
const firstExpansion=0x200000,lastExpansion=0x400000;
export function compactTileAddress(pc){
 if(!Number.isInteger(pc)||pc<firstExpansion||pc>=lastExpansion||pc%COMPACT_TILE_BYTES)throw Error('Atlas: endereço de tile inválido.');
 return (pc-firstExpansion)/COMPACT_TILE_BYTES;
}
export function compactTilePointer(index){
 if(!Number.isInteger(index)||index<0||index>65535)throw Error('Atlas: índice de tile inválido.');
 return ((0xc0+(index>>>10))<<16)|0x8000|((index&1023)<<5);
}
export function compactRefAddress(pc){
 if(!Number.isInteger(pc)||pc<firstExpansion||pc>=lastExpansion||pc%64)throw Error('Atlas: endereço de referência inválido.');
 return (pc-firstExpansion)/64;
}
export function compactRefPointer(index){
 if(!Number.isInteger(index)||index<0||index>=32768)throw Error('Atlas: referência inválida.');
 return ((0xc0+(index>>>9))<<16)|0x8000|((index&511)<<6);
}
const key=b=>b.join(',');
export function compactSceneGraph(frames,{blockTiles=COMPACT_BLOCK_TILES,headerRecords=[]}={}){
 if(![8,16,32,64].includes(blockTiles))throw Error('Atlas: tamanho do bloco inválido.');
 const tiles=[],blocks=[],tileKeys=new Map(),blockKeys=new Map(),rows=[];
 const intern=(value,list,keys)=>{const k=key(value);let i=keys.get(k);if(i===undefined){i=list.length;keys.set(k,i);list.push(value);}return i;};
 for(let i=0;i<frames.length;i++){
  const f=frames[i];if(!f)continue;
  if(!Number.isInteger(f.count)||f.bytes.length!==f.count*COMPACT_TILE_BYTES)throw Error('Atlas: página de tiles inválida.');
  const references=[];
  for(let j=0;j<f.count;j++)references.push(intern(f.bytes.slice(j*32,(j+1)*32),tiles,tileKeys));
  const refs=[];
  for(let j=0;j<references.length;j+=blockTiles){
   const ids=references.slice(j,j+blockTiles);
   while(ids.length<blockTiles)ids.push(ids[0]);
   refs.push(intern(ids,blocks,blockKeys));
  }
  rows.push({i,count:f.count,blocks:refs,frame:f});
 }
 const headers=headerRecords.map(b=>{
  if(b.length<64||b.length%32)throw Error('Atlas: cabeçalho inválido.');
  const references=[];for(let i=0;i<b.length-32;i+=32)references.push(intern(b.slice(i,i+32),tiles,tileKeys));
  return {references,palette:b.slice(-32)};
 });
 return {tiles,blocks,rows,headers,blockTiles};
}
export function measureCompactScene(frames,{extra=[],headerRecords=[],blockTiles=COMPACT_BLOCK_TILES,mapChunk=COMPACT_MAP_CHUNK,runtimeReserve=6144}={}){
 const graph=compactSceneGraph(frames,{blockTiles,headerRecords}),unique=new Map();
 for(const r of graph.rows){const f=r.frame;r.mapBlocks=[];for(let i=0;i<f.map.length;i+=mapChunk){const b=f.map.slice(i,i+mapChunk);unique.set(key(b),b);r.mapBlocks.push(b);}unique.set(key(f.palette),f.palette);}
 // Reuse the lists of map-row references independently across frames.
 const mapLists=new Map();
 for(const r of graph.rows){r.mapLists=[];const half=r.mapBlocks.length/2;for(let i=0;i<2;i++){
  const list=r.mapBlocks.slice(i*half,(i+1)*half),k=list.map(key).join('|');if(!mapLists.has(k))mapLists.set(k,list);r.mapLists.push(k);
 }}
 const recordKey=r=>[r.count,key(r.frame.palette),...r.mapBlocks.map(key),...r.blocks].join("|");
 const uniqueRows=new Map();for(const r of graph.rows){r.recordKey=recordKey(r);if(!uniqueRows.has(r.recordKey))uniqueRows.set(r.recordKey,r);}
 for(const b of extra)unique.set(key(b),b);
 for(const h of graph.headers)unique.set(key(h.palette),h.palette);
 const parts={tiles:graph.tiles.length*32,references:graph.blocks.length*blockTiles*2,records:[...uniqueRows.values()].reduce((n,r)=>n+COMPACT_RECORD_TILES+r.blocks.length*2,0),
  mapLists:[...mapLists.values()].reduce((n,list)=>n+list.length*2,0),headers:[...new Map(graph.headers.map(h=>[key(h.palette)+"|"+key(h.references),h])).values()].reduce((n,h)=>n+4+h.references.length*2,0),
  mapsPalettesAndExtra:[...unique.values()].reduce((n,b)=>n+((b.length+1)&~1),0),table:Math.max(128,frames.length)*4,runtime:runtimeReserve};
 return {graph,parts,required:Object.values(parts).reduce((a,b)=>a+b,0)};
}

// 4-byte palette pointer, 16-bit tile count, 16-bit reserved cell (patch lives in table ordinal),
// two 4-byte pointers to shared half-map reference lists, then tile references.
export const COMPACT_RUNTIME_BLOCK_TILES=32,COMPACT_MAP_CHUNK=64,COMPACT_MAP_ROWS=1792/COMPACT_MAP_CHUNK,COMPACT_RECORD_MAP=8,COMPACT_RECORD_TILES=16;
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255,0];
const cpu=pc=>0x800000|((pc>>15)<<16)|0x8000|(pc&32767);
const pc=a=>(a>>>16&127)*32768+(a&32767);
export function allocateCompactScene(input,frames,spans,{headerRecords=[],extraRecords=[],runtimeReserve=6144,retries=[],romSpace}={}){
 const measured=measureCompactScene(frames,{headerRecords,extra:extraRecords,blockTiles:COMPACT_RUNTIME_BLOCK_TILES,mapChunk:COMPACT_MAP_CHUNK,runtimeReserve});
 const pack=()=>writeCompactScene(input,frames,spans,extraRecords,runtimeReserve,measured,romSpace);
 const attempt=()=>romSpace?romSpace.attempt(pack):pack();
 for(const retry of retries){
  if(measured.required<=spans.reduce((n,s)=>n+s.end-s.start,romSpace?.free??0)){
   try{return attempt();}
   catch(e){if(!/espaço de ROM|sem espaço alinhado/.test(e.message))throw e;}
  }
  spans=retry();
 }
 return attempt();
}
function writeCompactScene(input,frames,spans,extraRecords,runtimeReserve,{graph,required},romSpace){
 const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 const free=spans.map(s=>({...s})),capacity=free.reduce((n,s)=>n+s.end-s.start,romSpace?.free??0);
 if(required>capacity)throw Error('Atlas: espaço de ROM insuficiente ('+required+' / '+capacity+' bytes).');
 function alloc(bytes,alignment=2){
  const size=(bytes.length+1)&~1;let selected,at;
  // References encoded in 64-byte units must stay in the expansion.
  // Full 24-bit pointers can target any LoROM bank.
  const shared=alignment===2?romSpace?.take('Atlas',size,2):null;
  if(shared!=null){out.set(bytes,shared);return cpu(shared);}
  for(const span of free){const pos=Math.floor((span.end-size)/alignment)*alignment;if(pos<span.start)continue;if(!selected||span.end-span.start<selected.end-selected.start){selected=span;at=pos;}}
  if(!selected)throw Error('Atlas: espaço de ROM insuficiente após alinhamento.');
  if(at+size<selected.end)free.push({start:at+size,end:selected.end});
  selected.end=at;out.set(bytes,at);return cpu(at);
 }
 const runtimeAt=alloc(new Uint8Array(runtimeReserve).fill(255));let runtimePos=0;
 const allocRuntime=bytes=>{const size=(bytes.length+1)&~1;if(runtimePos+size>runtimeReserve)throw Error('Atlas: código excede reserva.');const a=runtimeAt+runtimePos;out.set(bytes,pc(a));runtimePos+=size;return a;};
 // Aligned runs minimize fragmentation and cannot straddle mapper banks.
 const tileIds=[];
 for(let i=0;i<graph.tiles.length;){
  const candidates=free.map(s=>({s,lo:Math.ceil(s.start/32)*32,hi:Math.floor(s.end/32)*32})).filter(s=>s.hi>s.lo).sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo));
  if(!candidates.length)throw Error('Atlas: sem espaço alinhado para tiles.');
  const {s,lo,hi}=candidates[0],count=Math.min((hi-lo)/32,graph.tiles.length-i),at=hi-count*32;
  if(hi<s.end)free.push({start:hi,end:s.end});s.end=at;
  for(let j=0;j<count;j++){const p=at+j*32;out.set(graph.tiles[i++],p);tileIds.push(compactTileAddress(p));}
 }
 const dict=new Map(),intern=(bytes,alignment=2)=>{const k=key(bytes);if(!dict.has(k))dict.set(k,{bytes,address:0,alignment});const r=dict.get(k);r.alignment=Math.max(r.alignment,alignment);return r;};
 const blocks=graph.blocks.map(ids=>intern(Uint8Array.from(ids.flatMap(i=>word(tileIds[i]))),64));
 const mapLists=new Map();
 const rows=graph.rows.map(r=>{
  if(r.frame.map.length!==1792||r.frame.palette.length!==256)throw Error('Atlas: dimensões de quadro inválidas.');
  const maps=r.mapBlocks.map(b=>intern(b,64)),palette=intern(r.frame.palette),refs=r.blocks.map(i=>blocks[i]);
  const lists=r.mapLists.map((k,i)=>{if(!mapLists.has(k)){const entries=maps.slice(i*COMPACT_MAP_ROWS/2,(i+1)*COMPACT_MAP_ROWS/2);mapLists.set(k,{entries,bytes:new Uint8Array(entries.length*2)});}return mapLists.get(k);});
  return {...r,lists,palette,refs,bytes:new Uint8Array(COMPACT_RECORD_TILES+refs.length*2)};
 });
 const headerDict=new Map();const headers=graph.headers.map(h=>{const k=key(h.palette)+"|"+key(h.references);if(!headerDict.has(k))headerDict.set(k,{palette:intern(h.palette),refs:h.references.map(i=>tileIds[i]),bytes:new Uint8Array(4+h.references.length*2)});return headerDict.get(k);});
 const extras=extraRecords.map(b=>intern(b));
 const table=new Uint8Array(Math.max(128,frames.length)*4);
 const uniqueRows=new Map();for(const r of rows)if(!uniqueRows.has(r.recordKey))uniqueRows.set(r.recordKey,r);
 const patchCells=[...new Set([0,...rows.map(r=>r.frame.patchCell??0)])];
 if(patchCells.length>256)throw Error("Atlas: excesso de posições de marcador.");
 const patchTableAt=allocRuntime(Uint8Array.from(patchCells.flatMap(word)));
 const placements=[...dict.values(),...mapLists.values(),...uniqueRows.values(),...headerDict.values(),{bytes:table,isTable:true}].sort((a,b)=>(b.alignment??2)-(a.alignment??2)||b.bytes.length-a.bytes.length);
 let tableAt;
 for(const p of placements){p.address=alloc(p.bytes,p.alignment??2);if(p.isTable)tableAt=p.address;}
 for(const list of mapLists.values()){list.bytes.set(list.entries.flatMap(m=>word(compactRefAddress(pc(m.address)))));out.set(list.bytes,pc(list.address));}
 for(const r of uniqueRows.values()){
  r.bytes.set([...long(r.palette.address),...word(r.count),...word(0),...r.lists.flatMap(m=>long(m.address)),...r.refs.flatMap(b=>word(compactRefAddress(pc(b.address))))]);
  out.set(r.bytes,pc(r.address));
 }
 for(const r of rows){table.set(long(uniqueRows.get(r.recordKey).address),r.i*4);table[r.i*4+3]=patchCells.indexOf(r.frame.patchCell??0);}
 for(const h of headerDict.values()){h.bytes.set([...long(h.palette.address),...h.refs.flatMap(word)]);out.set(h.bytes,pc(h.address));}
 out.set(table,pc(tableAt));
 return {out,alloc:allocRuntime,tableAt,patchTableAt,capacity,required,extraAddresses:headers.map(h=>h.address),blobAddresses:extras.map(x=>x.address),remaining:free.reduce((n,s)=>n+s.end-s.start,romSpace?.free??0)};
}
