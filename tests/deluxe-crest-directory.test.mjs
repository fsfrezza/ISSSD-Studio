import {RomSpace} from '../src/core/deluxe-rom-space.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {stageDeluxeCrestDirectory} from '../src/core/deluxe-crest-directory.mjs';
import {decodeCrest4bpp} from '../src/core/deluxe-crest-4bpp.mjs';
const make=()=>({width:32,height:32,pixels:Array.from({length:1024},(_,i)=>i%16),colors:Array.from({length:16},(_,i)=>i*1000)});
const project={changes:{structure:{teams:Array.from({length:60},(_,i)=>({plusId:i}))},identityAssets:{teams:Object.fromEntries(Array.from({length:60},(_,i)=>[String(i),{useCrest:true,crest:make()}]))}}};
test('all 60 independent 4bpp crests fit in free 4MB banks and decode correctly',()=>{
 const base=new Uint8Array(0x400000).fill(0xff);
 const result=stageDeluxeCrestDirectory(base,project);
 assert.equal(result.records.length,60);
 assert.deepEqual(base,new Uint8Array(0x400000).fill(0xff));
 assert.equal(result.occupied.length,61);
 for(const {pc} of result.records){const d=decodeCrest4bpp(result.rom.slice(pc,pc+512),result.rom.slice(pc+512,pc+544));assert.deepEqual(d.pixels,make().pixels);}
 for(const [s,e] of result.occupied)for(const [a,b] of result.occupied)if(a!==s)assert.ok(e<=a||b<=s);
});
test('avoids occupied areas instead of overwriting other ROM patches',()=>{
 const base=new Uint8Array(0x400000).fill(0xff);base.fill(0x55,0x380000,0x388000);
 const out=stageDeluxeCrestDirectory(base,project);
 assert.equal(out.records.length,60);
 assert.deepEqual(out.rom.slice(0x380000,0x388000),base.slice(0x380000,0x388000));
});
test('missing crest keeps empty directory slot and does not synthesize graphics',()=>{
 const base=new Uint8Array(0x400000).fill(0xff);
 const out=stageDeluxeCrestDirectory(base,{changes:{structure:{teams:Array.from({length:60},(_,i)=>({plusId:i}))}}});
 assert.equal(out.records.length,0);
 assert.deepEqual(Array.from(out.rom.slice(out.directoryPc,out.directoryPc+180)),Array(180).fill(255));
});
test('crest data and directory reuse released opening ranges without overlap',()=>{
 const base=new Uint8Array(0x400000).fill(255);
 const openingRanges=[{start:0x1635d1,end:0x1635d1+544},{start:0x10ed19,end:0x10ed19+180}];
 const romSpace=new RomSpace(openingRanges);
 const result=stageDeluxeCrestDirectory(base,project,{romSpace});
 assert.equal(result.records[0].pc,0x1635d1);
 assert.equal(result.directoryPc,0x10ed19);
 assert.deepEqual([...result.rom.slice(0x10ed19,0x10ed1c)],[0xd1,0xb5,0xac]);
 assert.ok(result.records.slice(1).every(r=>r.pc>=0x380000));
 assert.equal(romSpace.free,0);
});
