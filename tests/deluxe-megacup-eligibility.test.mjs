import test from 'node:test';
import assert from 'node:assert/strict';
import {compileMegaCupEligibility} from '../src/core/deluxe-megacup-eligibility.mjs';
import {executeHook} from './65816-hook-harness.mjs';
test('native MegaCup confirm rejects only non-regular IDs, without changing other modes',()=>{
 const teams=Array.from({length:60},(_,i)=>i*2).filter(id=>![0,6,22,78,104,116].includes(id));
 const tableCpu=0xc08000,codeCpu=0xc08100,compiled=compileMegaCupEligibility(teams,tableCpu);
 const m=new Uint8Array(0x1000000);m.set(compiled.table,tableCpu);m.set(compiled.code,codeCpu);
 const word=(a,v)=>{m[a]=v&255;m[a+1]=v>>>8;};
 for(const mode of [0,0x21,0x20,0x401,0x2])for(let id=0;id<=120;id++){
  word(0x7e1648,mode);word(0x1526,id);word(0x152c,0xda0);
  const {r,calls}=executeHook(m,codeCpu,{a:0x7777,x:0x5678,p:1,dp:0x1500},new Set([0x85ad5f]));
  const deny=(mode===0x21||mode===0x20)&&!teams.includes(id);
  assert.equal(calls.length,deny?0:1);
  assert.equal(r.a,deny?0x7777:id);assert.equal(r.x,deny?0x5678:0xda0);
  assert.equal(r.s,0x1ff);
 }
});
