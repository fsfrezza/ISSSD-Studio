import test from 'node:test';
import assert from 'node:assert/strict';
import {MEGACUP_WRAM as w,compileMegaCupStandingsRoutine,megaCupStandingsReference} from '../src/core/deluxe-megacup-standings.mjs';
import {executeHook} from './65816-hook-harness.mjs';
const all=Array.from({length:60},(_,i)=>i*2);
const ids=all.filter(id=>![0,12,22,32,70,106].includes(id));
const cpu=0xf18000,codeCpu=0xf18200;
test('compact state leaves native metadata and neighboring blocks outside write regions',()=>{
 const intervals=[[w.records,w.recordBytes],[w.ranks,w.rankBytes],[w.scratch,w.scratchBytes],[w.sorted,w.sortedBytes],[w.penalties,w.penaltyBytes],[w.scores,w.scoreBytes]];
 for(const [a,size] of intervals){assert.ok(a>=0x7edc26&&a+size<=0x7edde0);for(const fixed of [0x7edd00,0x7edd02,0x7edd04,0x7edd06,0x7edd07,0x7edde0])assert.ok(fixed<a||fixed>=a+size);}
 for(let i=0;i<intervals.length;i++)for(let j=i+1;j<intervals.length;j++){const [a,aSize]=intervals[i],[b,bSize]=intervals[j];assert.ok(a+aSize<=b||b+bSize<=a);}
});
test('emitted 65816 ranking runs on 54 regular teams including noncontiguous runtime IDs',()=>{
 const compiled=compileMegaCupStandingsRoutine(ids,cpu);
 for(const round of [0,1,12,35,53]){
  const mem=new Uint8Array(0x1000000);mem.fill(0xa5,0x7edc00,0x7ede00);
  mem.set(compiled.table,cpu);mem.set(compiled.code,codeCpu);
  const records=new Uint16Array(60);
  for(const id of ids){const wins=(id*13+round*7)%(round+1);records[id/2]=wins*256+(round-wins);mem[w.records+id]=records[id/2]&255;mem[w.records+id+1]=records[id/2]>>>8;}
  const player=118;mem[w.player]=player;mem[w.player+1]=0;
  const before=mem.slice(0x7edc00,0x7ede00),initial={a:0x1234,x:0x5678,y:0x2345,p:0x09,db:0x8b,dp:0};
  const result=executeHook(mem,codeCpu,initial,new Set(),150000);
  for(const k of ['a','x','y','p','db','dp','s'])assert.equal(result.r[k],k==='s'?0x1ff:initial[k],k);
  const expected=megaCupStandingsReference(ids,records,player);
  assert.deepEqual([...mem.subarray(w.sorted,w.sorted+54)],expected.sorted);
  expected.sorted.forEach((id,i)=>assert.equal(mem[w.ranks+id/2],expected.ranks[i]));
  for(let a=0x7edc00;a<0x7ede00;a++)if(!(a>=w.sorted&&a<w.sorted+54)&&!(a>=w.ranks&&a<w.ranks+60)&&!(a>=w.scratch&&a<w.scratch+16))assert.equal(mem[a],before[a-0x7edc00],a.toString(16));
  for(const id of all.filter(id=>!ids.includes(id)))assert.equal(mem[w.ranks+id/2],0xa5);
 }
});
test('rejects duplicate, secret-count or out-of-range team tables and bank crossings',()=>{
 assert.throws(()=>compileMegaCupStandingsRoutine([...ids.slice(0,53),ids[0]],cpu));
 assert.throws(()=>compileMegaCupStandingsRoutine(ids,0xf1ffa0));
});

test('compact getters preserve registers and processor carry while returning the native word result',async()=>{
 const {compactMegaCupReadRoutine}=await import('../src/core/deluxe-megacup-standings.mjs');
 const mem=new Uint8Array(0x1000000);
 for(const [address,first] of [[w.sorted,true],[w.sorted,false],[w.ranks,false]]){
  mem.set(compactMegaCupReadRoutine(address,first),codeCpu);
  for(const v of [0,53,118]){
   const offset=first?0:53;
   mem[address+offset]=v;mem[address+offset+1]=0xff;
   const initial={x:106,y:0x3456,p:0x81,db:0x8b,dp:0};
   const {r}=executeHook(mem,codeCpu,initial);
   assert.equal(r.a,v);assert.equal(r.x,initial.x);assert.equal(r.y,initial.y);
   assert.equal(r.p,1|(v===0?2:0));assert.equal(r.db,initial.db);assert.equal(r.s,0x1ff);
  }
 }
});
test('compact consumer patches match the USA ROM exactly and refuse unexpected code',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const fs=await import('node:fs');
 const {planMegaCupCompactConsumers}=await import('../src/core/deluxe-megacup-standings.mjs');
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),base=raw.length%32768===512?raw.subarray(512):raw;
 const readers={first:0xf18200,sorted:0xf18240,rank:0xf18280};
 const plan=planMegaCupCompactConsumers(base,readers);assert.equal(plan.length,6);
 assert.deepEqual([...plan[0].after],[0x22,0x00,0x82,0xf1]);
 assert.deepEqual([...plan.at(-1).after],[0x9f,0x50,0xdd,0x7e]);
 const broken=base.slice();broken[plan[0].at]^=1;
 assert.throws(()=>planMegaCupCompactConsumers(broken,readers),/divergente/);
});

test('native win/loss writes and expanded 65816 classification cover all 53 rounds',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const fs=await import('node:fs');
 const {compileExpandedMegaCupCalendar}=await import('../src/core/deluxe-megacup-calendar.mjs');
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),base=raw.length%32768===512?raw.subarray(512):raw;
 const mem=new Uint8Array(0x1000000);
 // Execute original native score increment routines, not an equivalent JS update.
 const orig=base.slice(0x59b06,0x59b19);
 assert.deepEqual([...orig.slice(0,4)],[0xbf,0x26,0xdc,0x7e]);
 mem.set(orig,0x8b9b06);
 const slots=ids.map(id=>id/2),secret=all.filter(id=>!ids.includes(id)).map(id=>id/2);
 const changes={structure:{teams:all.map(id=>({name:'Equipe '+id})),groups:Array.from({length:9},(_,i)=>slots.slice(i*6,i*6+6)),secret}};
 const cal=compileExpandedMegaCupCalendar(changes),compiled=compileMegaCupStandingsRoutine(ids,cpu);
 mem.set(compiled.table,cpu);mem.set(compiled.code,codeCpu);mem[w.player]=118;
 const records=new Uint16Array(60);
 for(let r=0;r<53;r++){
  const row=cal.orders[r]*54;
  for(let j=0;j<54;j+=2){
   const a=cal.fixtures[row+j],b=cal.fixtures[row+j+1];
   const win=(a*17+b*3+r)%11<5?a:b,loss=win===a?b:a;
   executeHook(mem,0x8b9b06,{x:win});executeHook(mem,0x8b9b12,{x:loss});
   records[win/2]+=256;records[loss/2]++;
  }
  executeHook(mem,codeCpu,{},new Set(),150000);
  const expected=megaCupStandingsReference(ids,records,118);
  assert.deepEqual([...mem.subarray(w.sorted,w.sorted+54)],expected.sorted);
  for(const id of ids){
   assert.equal(mem[w.records+id]|mem[w.records+id+1]<<8,records[id/2]);
   assert.equal(mem[w.records+id]+mem[w.records+id+1],r+1);
   assert.equal(mem[w.ranks+id/2],expected.ranks[expected.sorted.indexOf(id)]);
  }
 }
 assert.equal(ids.reduce((sum,id)=>sum+mem[w.records+id+1],0),1431);
 assert.equal(ids.reduce((sum,id)=>sum+mem[w.records+id],0),1431);
 for(const id of all.filter(id=>!ids.includes(id)))assert.equal(mem[w.records+id]|mem[w.records+id+1]<<8,0);
});

test('ranking code uses the actual roster size and supports 118 rounds without six-bit rollover',()=>{
 for(const n of [36,42,48,54,60]){
  const teams=all.slice(0,n),compiled=compileMegaCupStandingsRoutine(teams,cpu);
  const mem=new Uint8Array(0x1000000);mem.set(compiled.table,cpu);mem.set(compiled.code,codeCpu);mem.fill(0xa5,w.sorted,w.sorted+w.sortedBytes);
  const rounds=2*(n-1),records=new Uint16Array(60);
  for(const id of teams){const wins=(id*13+rounds*7)%(rounds+1);records[id/2]=wins*256+(rounds-wins);mem[w.records+id]=records[id/2]&255;mem[w.records+id+1]=records[id/2]>>>8;}
  mem[w.player]=teams.at(-1);
  executeHook(mem,codeCpu,{},new Set(),200000);
  const expected=megaCupStandingsReference(teams,records,teams.at(-1));
  assert.deepEqual([...mem.subarray(w.sorted,w.sorted+n)],expected.sorted);
  expected.sorted.forEach((id,i)=>assert.equal(mem[w.ranks+id/2],expected.ranks[i]));
  assert.ok(mem.subarray(w.sorted+n,w.sorted+w.sortedBytes).every(v=>v===0xa5));
  const winMax=Math.max(...teams.map(id=>records[id/2]>>>8));assert.equal(records[expected.sorted[0]/2]>>>8,winMax);
 }
});
