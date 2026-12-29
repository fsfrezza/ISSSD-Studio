import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileExpandedMegaCupCalendar,megaCupScheduledMatch} from '../src/core/deluxe-megacup-calendar.mjs';
import {setMegaCupFormat} from '../src/core/deluxe-competitions.mjs';
import {compileMegaCupCalendarRuntime,planNativeMegaCupCalendar} from '../src/core/deluxe-megacup-calendar-runtime.mjs';
import {executeHook} from './65816-hook-harness.mjs';
const fixturesCpu=0xf18000,offsetsCpu=0xf1a000,offsetCpu=0xf1a800,pairCpu=0xf1a880,byteCpu=0xf1a900,byte8Cpu=0xf1a980;
const changes=n=>n===36?{}:{structure:{teams:Array.from({length:60},(_,i)=>({name:'Equipe '+i})),groups:Array.from({length:n/6},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
const write16=(m,a,v)=>{m[a]=v&255;m[a+1]=v>>>8;};
test('65816 calendar offset and fixture readers work in both legs at every team count',()=>{
 for(const n of [36,42,48,54,60])for(const format of ['single-round','double-round']){
  const c=changes(n);setMegaCupFormat(c,format);
  const cal=compileExpandedMegaCupCalendar(c),compiled=compileMegaCupCalendarRuntime(cal,{fixturesCpu,offsetsCpu});
  const m=new Uint8Array(0x1000000);for(const [at,bytes] of [[fixturesCpu,compiled.fixtures],[offsetsCpu,compiled.offsets],[offsetCpu,compiled.offsetRoutine],[pairCpu,compiled.pairRoutine],[byteCpu,compiled.byteRoutine],[byte8Cpu,compiled.byte8Routine]])m.set(bytes,at);
  for(let seed=0;seed<8;seed++)for(let round=0;round<compiled.rounds;round++){
   write16(m,0x7edc24,seed);write16(m,0x7e1652,round);
   const initial={x:0x1234,y:0x5678,p:0x09,db:0x8b};
   const {r}=executeHook(m,offsetCpu,initial),prev=executeHook(m,offsetCpu,{...initial,a:65535}).r;
   const expected=cal.orders[seed*(n-1)+round%(n-1)]*n|(round>=n-1?0x8000:0);
   assert.equal(r.a,expected);assert.equal(r.x,initial.x);assert.equal(r.y,initial.y);assert.equal(r.p&9,9);
   const preceding=Math.max(round-1,0);
   assert.equal(prev.a,cal.orders[seed*(n-1)+preceding%(n-1)]*n|(preceding>=n-1?0x8000:0));
   // Test all pairs at the first/last round of each leg, and one per other round.
   const indices=round===0||round===n-2||round===n-1||round===compiled.rounds-1?Array.from({length:n/2},(_,i)=>i*2):[0];
   for(const j of indices){
    const y=r.a+j,pair=executeHook(m,pairCpu,{...initial,y}).r;
    const first=pair.a&255,second=pair.a>>>8;assert.deepEqual([first,second],megaCupScheduledMatch(cal,seed,round,first));
    for(const [k,v] of [[0,first],[1,second]]){
     const a=executeHook(m,byteCpu,{...initial,y:y+k}).r;
     assert.equal(a.a,v);assert.equal(a.x,initial.x);assert.equal(a.y,y+k);
     const b=executeHook(m,byte8Cpu,{...initial,a:0xabcd,p:0x21,y:y+k}).r;
     assert.equal(b.a,0xab00|v);assert.equal(b.p&0x21,0x21);assert.equal(b.x,initial.x);
    }
   }
  }
  write16(m,0x7e1652,compiled.rounds);write16(m,0x7edc24,0);
  assert.equal(executeHook(m,offsetCpu).r.a,executeHook(m,offsetCpu,{a:65535}).r.a);
 }
});
test('native patches check all six consumers, widths, and dynamic bounds on the original ROM',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),base=raw.length%32768===512?raw.subarray(512):raw;
 const c=changes(54);setMegaCupFormat(c,'single-round');const compiled=compileMegaCupCalendarRuntime(compileExpandedMegaCupCalendar(c),{fixturesCpu,offsetsCpu});
 const opts={offsetCpu,pairCpu,byteCpu,byte8Cpu};
 const plan=planNativeMegaCupCalendar(base,compiled,opts);assert.equal(plan.length,15);
 assert.deepEqual([...plan.find(p=>p.at===0x596e1).after],[0xc9,54,0]);
 const corrupt=base.slice();corrupt[0x5964a]^=1;
 assert.throws(()=>planNativeMegaCupCalendar(corrupt,compiled,opts),/assinatura/);
});
