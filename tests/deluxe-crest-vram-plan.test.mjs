import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeCrest4bpp} from '../src/core/deluxe-crest-4bpp.mjs';
import {crestVramDmaPlan,simulateCrestVram} from '../src/core/deluxe-crest-vram-plan.mjs';
const crest={width:32,height:32,pixels:Array.from({length:1024},(_,i)=>(i%32^Math.floor(i/32))%16),colors:Array.from({length:16},(_,i)=>i*1700)};
test('compact 512-byte crest maps to four 128-byte 4bpp VRAM transfers',()=>{
 const plan=crestVramDmaPlan(crest);
 assert.deepEqual(plan.rows.map(r=>r.vramWord),[0x7400,0x7500,0x7600,0x7700]);
 assert.deepEqual(plan.rows.map(r=>r.bytes.length),[128,128,128,128]);
 assert.deepEqual(simulateCrestVram(plan).packed,encodeCrest4bpp(crest).tiles);
});
test('VRAM tile mapping leaves intervening selection tiles untouched',()=>{
 const {memory}=simulateCrestVram(crestVramDmaPlan(crest));
 for(const [a,b] of [[0x7400*2+128,0x7500*2],[0x7500*2+128,0x7600*2],[0x7600*2+128,0x7700*2]]){
  assert.ok(memory.subarray(a,b).every(v=>v===0));
 }
});
test('rejects VRAM destinations beyond 32KB word address range',()=>{
 assert.throws(()=>crestVramDmaPlan(crest,{baseWord:0x7e00}),/VRAM/);
});
