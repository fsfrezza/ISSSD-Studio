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
test('compact atlas retries a 812792-byte scene without overwriting populated ranges',async()=>{
 const {allocateCompactScene}=await import('../src/core/deluxe-scene-compact-packing.mjs');
 const input=new Uint8Array(0x400000);
 input.fill(255,0x310000,0x380000);
 input.fill(255,0x3a0000,0x3e0000);
 input.fill(255,0x2f0000,0x2f8000);
 input.fill(255,0x300000-(768756-23*32768)-0x400,0x300000);
 input.fill(255,0x380000,0x3a0000);
 for(const [a,b] of [[0x202600,0x204000],[0x222800,0x224000],[0x238800,0x23a000],
  [0x2c1800,0x2c4000],[0x2d0000,0x2d2000],[0x300000,0x302000],
  [0x3e0800,0x3e3400],[0x3f0000,0x3f2000],[0x243c00,0x245000]])input.fill(255,a,b);
 input[0x2c2000]=71;
 const spans=gradeFreeSpans(input,0x400,true);
 assert.ok(spans.every(s=>s.end<=0x380000||s.start>=0x3a0000));
 const extraRecords=Array.from({length:393},(_,i)=>{const b=new Uint8Array(2048);b.set([i,i>>8]);return b;});
 extraRecords.push(new Uint8Array(812792-393*2048-6144-512));
 const limited=gradeFreeSpans(input,0x400);
 assert.throws(()=>allocateCompactScene(input,[],limited,{extraRecords}),/812792 \/ 768756/);
 const result=allocateCompactScene(input,[],limited,{extraRecords,retries:[()=>spans]});
 assert.equal(result.out[0x2c2000],71);
 assert.equal(result.required,812792);
 const {snes9xAtlasSpans}=await import('../src/core/deluxe-grade-runtime.mjs');
 input.fill(0,0x200000,0x2f0000);
 input[0x380000]=17;
 const fallback=allocateCompactScene(input,[],limited,{extraRecords,retries:[()=>snes9xAtlasSpans(input)]});
 assert.equal(fallback.out[0x380000],17);
 assert.ok(fallback.out.subarray(0x388000,0x3a0000).some(v=>v!==255));
});
