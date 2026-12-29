import test from 'node:test';
import assert from 'node:assert/strict';
import {applyExpandedChampionshipEntry,NATIVE_QUALIFYING_DRAW_CODE,NATIVE_QUALIFYING_DRAW_HELPER,NATIVE_QUALIFYING_DRAW_HOOK} from '../src/core/deluxe-competition-runtime.mjs';
import {executeHook} from './65816-hook-harness.mjs';
test('expanded qualifying entry leaves native teams entirely untouched; inserts additional teams and preserves registers',()=>{
 for(const id of [0,60,70,72,104,118]){
  const memory=new Uint8Array(0x1000000);memory.set(NATIVE_QUALIFYING_DRAW_CODE,0x85fc60);
  memory[0x7e0da0]=id;memory.set([8,0,10],0x7edc00);memory[0x7e165e]=4;
  const initial={a:0x1234,x:0x5678,y:0x9abc,p:0x01,db:0x8b};
  const result=executeHook(memory,0x85fc60,initial,new Set([0x85bd11]));
  assert.equal(result.calls.length,1);assert.equal(result.calls[0].target,0x85bd11);
  for(const k of ['a','x','y','p','db'])assert.equal(result.r[k],initial[k],k);
  assert.deepEqual([...memory.subarray(0x7edc00,0x7edc03)],[id>=72?id:8,0,10]);
  assert.equal(memory[0x7e165e],id>=72?0:4);
 }
});
test('native ROM and reserved sites are protected; expanded ROM is patched only at the known locations',()=>{
 const base=new Uint8Array(0x200000).fill(255);base.set([0x20,0x11,0xbd],NATIVE_QUALIFYING_DRAW_HOOK);
 const out=base.slice();assert.equal(applyExpandedChampionshipEntry(out,base,undefined),false);assert.deepEqual(out,base);
 assert.equal(applyExpandedChampionshipEntry(out,base,{teams:Array(60)}),true);
 assert.deepEqual([...out.slice(NATIVE_QUALIFYING_DRAW_HOOK,NATIVE_QUALIFYING_DRAW_HOOK+3)],[0x20,0x60,0xfc]);
 assert.deepEqual(out.slice(NATIVE_QUALIFYING_DRAW_HELPER,NATIVE_QUALIFYING_DRAW_HELPER+NATIVE_QUALIFYING_DRAW_CODE.length),NATIVE_QUALIFYING_DRAW_CODE);
 assert.throws(()=>applyExpandedChampionshipEntry(out,base,{teams:Array(60)}),/incompatível/);
});
