import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {executeHook} from './65816-hook-harness.mjs';
import {verticalScoreCells,compileVerticalScoreboard,applyDeluxeVerticalScoreboard,sevenSegmentAtlas,applyDeluxeSevenSegmentHud} from '../src/core/deluxe-vertical-scoreboard.mjs';
const fixture=process.env.ISSSD_DELUXE_ROM;
const native=[0xc0,0xc1,0xc3,0xc5,0xc6,0xc8,0xca,0xcc,0xce,0xc0cb,0x80c0,0xc2,0xc4,0x80c5,0xc7,0xc9,0xcb,0xcd,0x80ce,0xc0ca];
test('executed vertical HUD handles team orientation, zero suppression, 2-digit scores and backup map',()=>{
 const m=new Uint8Array(0x1000000),set=(a,n)=>{m[a]=n&255;m[a+1]=n>>8;},get=a=>m[a]|m[a+1]<<8;
 native.forEach((n,i)=>set(0x81e5a0+i*2,n));
 for(const backup of [false,true]){
  m.set(compileVerticalScoreboard(backup),0xb0d000);
  for(const reverse of [false,true])for(const a of [0,1,9,10,17,99,100])for(const b of [0,7,23,99]){
   set(0x7e0da4,reverse?0x8000:0);set(0x7e0da2,a);set(0x7e0ea2,b);
   const {calls,r}=executeHook(m,0xb0d000,{p:8},new Set([0x808de8,0x808e17,0x808e22]));
   assert.equal(r.s,0x1ff);assert.equal(r.p&8,8);
   const scores=(reverse?[b,a]:[a,b]).map(x=>Math.min(99,x));
   for(let y=0;y<4;y++){
    const row=verticalScoreCells(y),n=scores[y>>1],t=Math.floor(n/10);
    row[7]=t?native[t+(y&1)*10]|0x2000:0x2000;row[8]=native[n%10+(y&1)*10]|0x2000;
    const got=backup?row.map((_,x)=>get(0x7ff280+(y*32+x)*2)):calls.filter(c=>c.target===0x808e17).slice(y*14,y*14+14).map(c=>c.a);
    assert.deepEqual(got,row);
   }
   assert.equal(get(0x7e0da2),a);assert.equal(get(0x7e0ea2),b);
  }
 }
});
test('native blank subroutine remains intact; digital atlas fits the original tiles',{skip:!fixture},()=>{
 const base=fs.readFileSync(fixture),out=new Uint8Array(base),changes={screenDesigns:{scoreboard:{layout:'vertical',hud:{identity:'flag',clockStyle:'digital'}}}};
 assert.equal(applyDeluxeVerticalScoreboard(out,changes),true);
 assert.deepEqual(out.slice(0x120f1a,0x120f1f),new Uint8Array(base.slice(0x120f1a,0x120f1f)));
 assert.equal(out[0x120f1f],0x5c);
 const atlas=sevenSegmentAtlas(base);assert.equal(atlas.length,240);
 assert.equal(applyDeluxeSevenSegmentHud(out,base,changes),true);
 assert.notDeepEqual(out.slice(0x121206,0x12120a),new Uint8Array(base.slice(0x121206,0x12120a)));
});

test('original introduction applies only confirmed flags and rejects an empty team list',async()=>{
 const {applyDeluxeIntroFlags}=await import('../src/core/deluxe-intro-flags.mjs');
 const out=new Uint8Array(16).fill(0x5a),changes={structure:{teams:[]},screenDesigns:{'match-intro':{layout:'original'}},screenAdjustments:{introFlags:{enabled:true,draft:true}}};
 const before=structuredClone(changes);
 assert.throws(()=>applyDeluxeIntroFlags(out,out,{changes}),/equipes cadastradas/);
 applyDeluxeIntroFlags(out,out,{changes:{...changes,screenAdjustments:{introFlags:{draft:true,enabled:false}}}});
 assert.ok(out.every(v=>v===0x5a));assert.deepEqual(changes,before);
});

test('vertical digital HUD uses private BG3 color attributes and preserves transparent cells',{skip:!fixture},()=>{
 const base=fs.readFileSync(fixture),out=new Uint8Array(base);
 const changes={screenDesigns:{scoreboard:{layout:'vertical',hud:{identity:'flag',clockStyle:'digital'}}}};
 applyDeluxeVerticalScoreboard(out,changes);
 applyDeluxeSevenSegmentHud(out,base,changes);
 assert.equal(verticalScoreCells(1,0x2c00)[3],0x2dea);
 assert.equal(verticalScoreCells(1,0x2c00)[0],0x2000);
 for(const at of [0x1212d7,0x1212df,0x121346,0x12134e])assert.equal(out[at],0x2c);
 for(const at of [0x121186,0x1211ad])assert.equal(out[at],0x2d);
 const at=0x121206,hook=out[at+1]|out[at+2]<<8|out[at+3]<<16,pc=((hook>>16)&0x7f)*0x8000+(hook&0x7fff);
 const loader=Buffer.from(out.slice(pc,pc+128));
 assert.ok(loader.includes(Buffer.from([0x8f,0x1a,0x2c,0x7e])));
 assert.ok(loader.includes(Buffer.from([0x8f,0x1a,0x2e,0x7e])));
});

test('private HUD refreshes its atlas on native pause return',{skip:!fixture},()=>{
 const base=fs.readFileSync(fixture),out=new Uint8Array(0x400000).fill(255);out.set(base);
 const changes={structure:{teams:[{name:'BRASIL'},{name:'SUÉCIA'}]},screenDesigns:{scoreboard:{layout:'vertical',hud:{identity:'flag',clockStyle:'digital'}}}};
 assert.equal(applyDeluxeSevenSegmentHud(out,base,changes),true);
 const cpu=at=>out[at+1]|out[at+2]<<8|out[at+3]<<16;
 const pc=a=>((a>>16)&127)*32768+(a&32767);
 const resume=pc(cpu(0x336d)),entry=cpu(0x121206);
 assert.deepEqual([...out.slice(resume,resume+8)],[0x22,0x4a,0xa6,0xa4,0x5c,(entry+4)&255,(entry+4)>>8&255,(entry+4)>>16&255]);
});

test('confirmed flags patch the original match presentation',{skip:!fixture},async()=>{
 const {applyDeluxeIntroFlags}=await import('../src/core/deluxe-intro-flags.mjs');
 const raw=new Uint8Array(fs.readFileSync(fixture)),base=raw.slice(raw.length%32768);
 const out=new Uint8Array(0x400000).fill(255);out.set(base);
 const changes={structure:{teams:[{sourceTeam:0,plusId:0}]},screenAdjustments:{introFlags:{enabled:true,draft:true}},screenDesigns:{'match-intro':{layout:'original'}}};
 applyDeluxeIntroFlags(out,base,{changes});
 assert.deepEqual([...out.slice(0x1bac0,0x1bac4)],[0x22,0x40,0xfe,0xae]);
 assert.notEqual(out[0x2a0202],255);
});
