import test from 'node:test';
import assert from 'node:assert/strict';
import {compileExpandedMegaCupCalendar} from '../src/core/deluxe-megacup-calendar.mjs';
import {setMegaCupFormat} from '../src/core/deluxe-competitions.mjs';
import {compileMegaCupSave,MEGACUP_SAVE as s} from '../src/core/deluxe-megacup-save.mjs';
import {executeHook} from './65816-hook-harness.mjs';
test('expanded battery snapshot round-trips all 60 records, rejects corruption and unavailable rounds',()=>{
 const c={structure:{teams:Array.from({length:60},(_,i)=>({name:'Team '+i})),groups:Array.from({length:9},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
 setMegaCupFormat(c,'double-round');
 const cal=compileExpandedMegaCupCalendar(c),{save,load}=compileMegaCupSave(cal);
 const m=new Uint8Array(0x1000000),word=(a,v)=>{m[a]=v&255;m[a+1]=v>>>8;},read=a=>m[a]|m[a+1]<<8;
 m.set(save,0xc08000);m.set(load,0xc08400);
 s.fields.forEach((a,i)=>word(0x7e0000+a,i));word(0x7e1648,0x21);word(0x7e1652,105);word(0x7edc24,7);
 for(let i=0;i<60;i++){word(0x7edc26+i*2,(i%54)*256+(105-i%54));m[0x7ee2d0+i]=i;}
 const records=m.slice(0x7edc26,0x7edc9e),fields=s.fields.map(a=>read(0x7e0000+a));
 executeHook(m,0xc08000,{},new Set([0x86ce00]));
 assert.equal(read(s.start),0x4d47);
 m.fill(0,0x7edc26,0x7edc9e);s.fields.forEach(a=>word(0x7e0000+a,0));
 const loaded=executeHook(m,0xc08400,{p:1},new Set([0x83f674]));
 assert.equal(loaded.calls.length,0);assert.equal(loaded.r.p&1,0);assert.deepEqual(m.slice(0x7edc26,0x7edc9e),records);
 assert.deepEqual(s.fields.map(a=>read(0x7e0000+a)),fields);
 m[s.records]^=1;
 assert.equal(executeHook(m,0xc08400,{},new Set([0x83f674])).calls[0].target,0x83f674);
 m[s.records]^=1;m[0x7ee2d0]^=1;
 assert.equal(executeHook(m,0xc08400,{},new Set([0x83f674])).calls[0].target,0x83f674);
 word(0x7e1652,106);executeHook(m,0xc08000,{},new Set([0x86ce00]));assert.equal(read(s.start),0);
});
