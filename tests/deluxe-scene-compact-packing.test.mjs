import test from 'node:test';
import assert from 'node:assert/strict';
import {compactSceneGraph,compactTileAddress,compactTilePointer,measureCompactScene} from '../src/core/deluxe-scene-compact-packing.mjs';
test('compact tile references preserve every byte, share blocks and respect LoROM addressing',()=>{
 const tiles=Array.from({length:50},(_,i)=>Uint8Array.from({length:32},(_,j)=>(j*3+i)&255));
 const frames=Array.from({length:20},(_,i)=>{
  const seq=[...tiles.slice(0,32),...tiles.slice(i,i+10)],bytes=new Uint8Array(seq.length*32);
  seq.forEach((t,j)=>bytes.set(t,j*32));
  return {bytes,count:seq.length,map:new Uint8Array(1792),palette:new Uint8Array(256)};
 });
 const {rows,blocks,tiles:dict}=compactSceneGraph(frames);
 assert.equal(dict.length,32);
 for(const r of rows){
  const decoded=new Uint8Array(r.count*32);
  r.blocks.flatMap(i=>blocks[i]).slice(0,r.count).forEach((t,j)=>decoded.set(dict[t],j*32));
  assert.deepEqual(decoded,r.frame.bytes);
 }
 assert.ok(blocks.length<rows.reduce((n,r)=>n+r.blocks.length,0));
 for(const offset of [0x200000,0x207fe0,0x208000,0x3fffe0]){
  const ptr=compactTilePointer(compactTileAddress(offset));assert.equal(((ptr>>16)&127)*32768+(ptr&32767),offset);
 }
 assert.throws(()=>compactTileAddress(0x200001));assert.throws(()=>compactTileAddress(0x400000));
 const result=measureCompactScene(frames);assert.ok(result.required<frames.reduce((n,f)=>n+f.bytes.length+f.map.length+f.palette.length,0));
});
import {allocateCompactScene,COMPACT_RECORD_TILES,COMPACT_MAP_CHUNK,COMPACT_MAP_ROWS,compactRefPointer} from '../src/core/deluxe-scene-compact-packing.mjs';
test('physical allocation roundtrips complete map, palette, tiles and headers without overwriting occupied bytes',()=>{
 const f={count:35,bytes:Uint8Array.from({length:35*32},(_,i)=>(i*7+(i>>5))&255),map:Uint8Array.from({length:1792},(_,i)=>(i*13+(i>>7))&255),palette:Uint8Array.from({length:256},(_,i)=>i),patchCell:391};
 const h=f.bytes.slice(0,29*32),input=new Uint8Array(0x400000).fill(0xa5),spans=[{start:0x208021,end:0x210000},{start:0x210000,end:0x218000}];
 spans.forEach(s=>input.fill(255,s.start,s.end));
 const r=allocateCompactScene(input,[f,,{...f,patchCell:500}],spans,{headerRecords:[h]});
 const read16=p=>r.out[p]|r.out[p+1]<<8,ptr=p=>read16(p)|(r.out[p+2]<<16),pc=a=>(a>>>16&127)*32768+(a&32767);
 const row=pc(ptr(pc(r.tableAt)));
 assert.equal(read16(row+4),35);assert.equal(read16(row+6),0);
 assert.equal(ptr(pc(r.tableAt)+8),ptr(pc(r.tableAt)));
 assert.equal(read16(pc(r.patchTableAt)+2*r.out[pc(r.tableAt)+3]),391);
 assert.equal(read16(pc(r.patchTableAt)+2*r.out[pc(r.tableAt)+11]),500);
 assert.deepEqual(r.out.slice(pc(ptr(row)),pc(ptr(row))+256),f.palette);
 for(let i=0;i<COMPACT_MAP_ROWS;i++){const top=COMPACT_MAP_ROWS/2,list=pc(ptr(row+8+(i>=top?4:0)));const p=pc(compactRefPointer(read16(list+(i>=top?i-top:i)*2)));assert.deepEqual(r.out.slice(p,p+COMPACT_MAP_CHUNK),f.map.slice(i*COMPACT_MAP_CHUNK,(i+1)*COMPACT_MAP_CHUNK));}
 for(let i=0;i<f.count;i++){const block=pc(compactRefPointer(read16(row+COMPACT_RECORD_TILES+(i>>5)*2))),p=pc(compactTilePointer(read16(block+(i&31)*2)));assert.deepEqual(r.out.slice(p,p+32),f.bytes.slice(i*32,i*32+32));}
 const head=pc(r.extraAddresses[0]);
 for(let i=0;i<28;i++){const p=pc(compactTilePointer(read16(head+4+i*2)));assert.deepEqual(r.out.slice(p,p+32),h.slice(i*32,i*32+32));}
 assert.deepEqual(r.out.slice(pc(ptr(head)),pc(ptr(head))+32),h.slice(-32));
 assert.deepEqual(r.out.slice(0x200000,spans[0].start),input.slice(0x200000,spans[0].start));
 assert.deepEqual(r.out.slice(0x218000),input.slice(0x218000));
 assert.equal(r.required+r.remaining,r.capacity);
});
test('independent top and bottom maps share reference lists without losing any map row',()=>{
 const maps=Array.from({length:8},(_,i)=>Uint8Array.from({length:896},(_,j)=>(i*31+j*17+(j>>6))&255));
 const frames=Array.from({length:16},(_,i)=>{const map=new Uint8Array(1792);map.set(maps[i>>2]);map.set(maps[4+(i&3)],896);return {map,count:1,bytes:new Uint8Array(32),palette:new Uint8Array(256)};});
 const measured=measureCompactScene(frames,{blockTiles:32});
 assert.equal(measured.parts.mapLists,8*COMPACT_MAP_ROWS);
 const input=new Uint8Array(0x400000).fill(255),r=allocateCompactScene(input,frames,[{start:0x200000,end:0x208000}]);
 const word=p=>r.out[p]|r.out[p+1]<<8,pointer=p=>word(p)|(r.out[p+2]<<16),pc=a=>(a>>>16&127)*32768+(a&32767);
 const addresses=frames.map((_,i)=>{const p=pc(pointer(pc(r.tableAt)+i*4));return [pointer(p+8),pointer(p+12)];});
 assert.equal(new Set(addresses.map(a=>a[0])).size,4);
 assert.equal(new Set(addresses.map(a=>a[1])).size,4);
 for(let i=0;i<frames.length;i++)for(let j=0;j<COMPACT_MAP_ROWS;j++){
  const top=COMPACT_MAP_ROWS/2,p=pc(compactRefPointer(word(pc(addresses[i][j>=top?1:0])+2*(j>=top?j-top:j))));
  assert.deepEqual(r.out.slice(p,p+COMPACT_MAP_CHUNK),frames[i].map.slice(j*COMPACT_MAP_CHUNK,(j+1)*COMPACT_MAP_CHUNK));
 }
});
