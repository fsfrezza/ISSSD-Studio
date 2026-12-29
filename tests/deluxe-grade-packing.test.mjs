import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateScene,gradeFreeSpans,prepareGradePages} from '../src/core/deluxe-grade-runtime.mjs';
import {STADIUM_MAP_SPLIT} from '../src/core/deluxe-stadium-design-runtime.mjs';
import {menuFrames} from '../src/core/deluxe-menu-design-frames.mjs';
import {screenDesign} from '../src/core/deluxe-screen-designs.mjs';

const bank=0x8000;
const pc=(a,i)=>((a[i+2]&127)*bank)+((a[i]|a[i+1]<<8)&32767);
function noisy(n,seed){
 let s=seed;return Uint8Array.from({length:n},()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s&255;});
}

test('grade packing reclaims bounded lower bank tails without touching populated bytes or reserved banks',()=>{
 const input=new Uint8Array(0x400000);
 // Simulate a heavily populated expansion, with only twelve empty banks.
 for(let at=0x2f0000;at<0x350000;at+=bank)input.fill(255,at,at+bank);
 for(const at of [0x200000,0x210000,0x218000,0x220000,0x230000,0x238000,0x2d8000])input.fill(255,at+0x2000,at+bank);
 // F0–F3 may look empty but must never be used (ZSNES).
 input.fill(255,0x380000,0x3a0000);
 const spans=gradeFreeSpans(input);
 const tight=gradeFreeSpans(input,0x400);
 assert.ok(tight.reduce((n,s)=>n+s.end-s.start,0)>spans.reduce((n,s)=>n+s.end-s.start,0));
 assert.ok(tight.every(s=>s.start>=0x200000&&!(s.start>=0x380000&&s.start<0x3a0000)&&input.subarray(s.start,s.end).every(v=>v===255)));
 assert.ok(tight.some(s=>s.end===0x208000&&s.start>=0x204000));
 assert.ok(spans.some(s=>s.start>=0x204000&&s.end===0x208000));
 assert.ok(spans.every(s=>s.start>=0x200000&&s.end-s.start<=bank&&!(s.start>=0x380000&&s.start<0x3a0000)));
 // 85 frames with unique maps, palettes and 96 unique tiles each. The
 // previous whole-bank allocator had only 384 KiB and could not fit them.
 const shared=noisy(32*32,123),frames=Array.from({length:85},(_,i)=>{
  const bytes=new Uint8Array(128*32);bytes.set(shared);bytes.set(noisy(96*32,9000+i),shared.length);
  return {map:noisy(1792,1000+i),palette:noisy(256,4000+i),bytes,count:128};
 });
 const p=allocateScene(input,frames,8);
 assert.ok(p.required>12*bank);
 assert.ok(p.required<=p.capacity);
 const at=((p.tableAt>>16&127)*bank)+(p.tableAt&32767);
 for(let i=0;i<frames.length;i++){
  const f=frames[i],r=pc(p.out,at+i*4);
  const m=pc(p.out,r),tail=pc(p.out,r+4),pal=pc(p.out,r+8);
  assert.deepEqual(p.out.slice(m,m+STADIUM_MAP_SPLIT),f.map.slice(0,STADIUM_MAP_SPLIT));
  assert.deepEqual(p.out.slice(tail,tail+1792-STADIUM_MAP_SPLIT),f.map.slice(STADIUM_MAP_SPLIT));
  assert.deepEqual(p.out.slice(pal,pal+256),f.palette);
  for(let j=0;j<16;j++){
   const tile=pc(p.out,r+16+j*4);
   assert.deepEqual(p.out.slice(tile,tile+256),f.bytes.slice(j*256,(j+1)*256));
  }
 }
 assert.deepEqual(p.out.slice(0x380000,0x3a0000),input.slice(0x380000,0x3a0000));
 for(let i=0x200000;i<input.length;i++)if(input[i]!==255)assert.equal(p.out[i],input[i]);
});

test('family-local tile ordering preserves the global shared prefix on every page',async()=>{
 const changes={screenDesigns:Object.fromEntries([['01','lista'],['02','tres-colunas'],['04','grade']].map(([id,layout])=>[id,{...screenDesign({},id),layout}]))};
 const raw=await menuFrames({changes}),families=raw.map((_,i)=>i<72?1:i<75?2:i<81?3:4);
 const packed=prepareGradePages(raw,families),frames=packed.frames.filter(Boolean),first=frames[0].bytes.slice(0,packed.common*32);
 for(const f of frames)assert.deepEqual(f.bytes.slice(0,first.length),first);
 // Every map index still points to a tile in its own complete page.
 for(const f of frames)for(let i=0;i<f.map.length;i+=2)assert.ok(((f.map[i]|f.map[i+1]<<8)&1023)<f.count);
});
