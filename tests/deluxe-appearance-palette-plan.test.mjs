import test from 'node:test';
import assert from 'node:assert/strict';
import {planVisibleAppearance,remapOutfieldObjAttribute} from '../src/core/deluxe-appearance-palette-plan.mjs';
const p=i=>[0,...Array(15).fill(i)];
test('three profiles from one team and one from the other fit the four physical line palettes',()=>{
 const req=[{id:'0:1',palette:p(1)},{id:'0:2',palette:p(2)},{id:'0:3',palette:p(3)},{id:'1:4',palette:p(4)},{id:'0:5',palette:p(1)}],r=planVisibleAppearance(req);
 assert.ok(r.ok);assert.equal(r.required,4);assert.equal(r.uploads.length,4);assert.equal(r.assignments.find(a=>a.id==='0:1').slot,r.assignments.find(a=>a.id==='0:5').slot);
 const reordered=planVisibleAppearance(req.slice().reverse(),r.slots);assert.ok(reordered.ok);assert.equal(reordered.uploads.length,0);
 for(const a of reordered.assignments)assert.equal(a.slot,r.assignments.find(b=>a.id===b.id).slot);
});
test('five different simultaneous profiles fail explicitly, no approximation or overwriting reserved palettes',()=>{
 const r=planVisibleAppearance(Array.from({length:5},(_,i)=>({id:'0:'+i,palette:p(i)})));
 assert.deepEqual(r,{ok:false,required:5,capacity:4,assignments:[],uploads:[]});
});
test('attributes retain tile page, priority, flips and numbers/keeper/effects palettes',()=>{
 for(let a=0;a<256;a++)for(let slot=0;slot<4;slot++){
  const b=remapOutfieldObjAttribute(a,slot);
  assert.equal(b&0xf1,a&0xf1);
  assert.equal(b>>1&7,(a>>1&7)<4?slot:(a>>1&7));
 }
});
