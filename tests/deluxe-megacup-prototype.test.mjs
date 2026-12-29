import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stageMegaCupPrototype} from '../src/core/deluxe-megacup-prototype.mjs';
import {setMegaCupFormat} from '../src/core/deluxe-competitions.mjs';

test('experimental native integration is isolated, guarded and dynamically sized', {skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const base=raw.length%32768===512?raw.subarray(512):raw;
 const input=new Uint8Array(0x400000).fill(255);
 input.set(base);input.fill(0x42,0x200000,0x208000);
 const original=input.slice();
 for(const n of [36,54,60])for(const format of ['single-round','double-round']){
  const changes=n===36?{}:{structure:{teams:Array.from({length:60},(_,i)=>({name:'Equipe '+i})),groups:Array.from({length:n/6},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
  setMegaCupFormat(changes,format);
  const p=stageMegaCupPrototype(input,base,changes);
  assert.equal(p.calendar.teams.length,n);
  assert.equal(p.patches.length,33+Number((n-1)*(format==='double-round'?2:1)>=100));
  assert.equal(p.allocation.start,0x208000);
  assert.ok(p.allocation.end<=0x20a000);
  assert.deepEqual(p.rom.subarray(0x200000,0x208000),original.subarray(0x200000,0x208000));
  const rounds=(n-1)*(format==='double-round'?2:1);
  assert.deepEqual([...p.rom.subarray(0x59a32,0x59a35)],[0xc9,rounds+1,0]);
  assert.deepEqual([...p.rom.subarray(0x59d7f,0x59d82)],[0xc9,n/6-1,0]);
  assert.deepEqual([...p.rom.subarray(0x5a29d,0x5a2a5)],[0xc9,rounds,0,0x90,3,0x4c,0xa8,0xa2]);
  assert.deepEqual(input,original);
 }
 input[0x5964a]^=1;
 assert.throws(()=>stageMegaCupPrototype(input,base,{}),/conflita/);
});
