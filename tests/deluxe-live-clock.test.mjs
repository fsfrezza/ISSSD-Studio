import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {executeHook} from './65816-hook-harness.mjs';
import {CLOCK_CPU,CLOCK_NATIVE,clockBcd,clockSeconds,compileClockCalculator,nativeClockDurations,applyDeluxeLiveClock,phaseStrip} from '../src/core/deluxe-live-clock.mjs';
import {scoreboardClock} from '../src/core/deluxe-hud-options.mjs';
test('emitted 65816 display-clock helper uses the real timers and all four phases without changing WRAM',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=fs.readFileSync(process.env.ISSSD_DELUXE_ROM),duration=nativeClockDurations(base,true),m=new Uint8Array(0x1000000),set=(a,v)=>{m[a]=v&255;m[a+1]=v>>8;};
 for(const direction of ['up','down'])for(const scope of ['period','continuous']){
  const options={direction,scope};m.set(compileClockCalculator(base,options,true).code,CLOCK_CPU);
  for(let index=0;index<4;index++)for(let period=0;period<4;period++){
   const n=duration.normal[index],e=duration.extra[index],d=period<2?n:e;
   for(const elapsed of [0,1,29,30,59,d-1,d].filter(v=>v<=d)){
    set(CLOCK_NATIVE.period,period);set(CLOCK_NATIVE.duration,index);set(CLOCK_NATIVE.elapsed,clockBcd(elapsed));set(CLOCK_NATIVE.remaining,clockBcd(d-elapsed));
    const before=m.slice(0x7e0000,0x7e2000),{r}=executeHook(m,CLOCK_CPU,{x:0x1234,y:0x5678});
    const expected=direction==='up'?elapsed+(scope==='continuous'?[0,n,2*n,2*n+e][period]:0):d-elapsed+(scope==='continuous'?[n,0,e,0][period]:0);
    assert.equal(clockSeconds(r.a),expected,JSON.stringify({direction,scope,index,period,elapsed}));assert.equal(r.x,0x1234);assert.equal(r.y,0x5678);assert.deepEqual(m.slice(0x7e0000,0x7e2000),before);
   }
  }
 }
});

test('clock adapter changes only display queues and leaves the actual game-time code intact',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const b=fs.readFileSync(process.env.ISSSD_DELUXE_ROM),out=new Uint8Array(b);
 assert.equal(applyDeluxeLiveClock(out,b,{screenDesigns:{scoreboard:{layout:'original',hud:{direction:'up'}}}}),false);assert.deepEqual(out,new Uint8Array(b));
 assert.equal(applyDeluxeLiveClock(out,b,{screenDesigns:{scoreboard:{layout:'vertical',hud:{direction:'up',scope:'continuous'}}}}),true);
 assert.deepEqual(out.slice(0x121230,0x1212d8),new Uint8Array(b.slice(0x121230,0x1212d8)));
 assert.equal(out[0x121305],0x5c);assert.equal(out[0x12136c],0x5c);
});

test('phase labels are optional, editable and maintain an independent period marker',()=>{
 const normal=phaseStrip('TEMPO NORMAL','1T'),extra=phaseStrip('PRORROGAÇÃO','1T'),hidden=phaseStrip('','2T');
 assert.equal(normal.length,128);assert.notDeepEqual(normal.slice(0,112),extra.slice(0,112));assert.deepEqual(normal.slice(112),extra.slice(112));assert.ok(hidden.slice(0,112).every(n=>n===0));assert.notDeepEqual(normal.slice(112),hidden.slice(112));
});
