import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileLeagueHeader,compileLeaguePalette,leagueRoundTiles,leaguePalette,leagueRoundLabel,validateLeagueVisual} from '../src/core/deluxe-league-visual.mjs';
import {LEAGUE_TABLE_SCREENS,LEAGUE_FADE_CALL} from '../src/core/deluxe-league-visual.mjs';
import {NATIVE_MENU_FONTS} from '../src/core/deluxe-menu-fields.mjs';
import {executeHook} from './65816-hook-harness.mjs';
import {leagueTableSample,renderLeaguePreview} from '../deluxe-editor/league-table-editor.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {setMegaCupFormat} from '../src/core/deluxe-competitions.mjs';
import {stageMegaCupPrototype} from '../src/core/deluxe-megacup-prototype.mjs';
const visual={style:'clean',theme:'estadio',inherit:false,colors:{}};
const fixture=()=>{
 const b=new Uint8Array(0x200000).fill(255);
 for(const c of ' ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789/'){
  const n=NATIVE_MENU_FONTS.TallMenuText[c];b[0x3be6a+n*2]=c===' '?0:c.charCodeAt(0);b[0x3be6b+n*2]=c===' '?0:c.charCodeAt(0)+32;
 }
 return b;
};
test('round headers preserve data, use the correct completed round, and schedule only the changed BG maps',()=>{
 const base=fixture(),m=new Uint8Array(0x1000000),read=a=>m[a]|m[a+1]<<8,put=(a,v)=>{m[a]=v&255;m[a+1]=v>>>8;};
 const map=(x,y)=>0x7fe000+2*(y*32+x),entry=0xc09000,pal=0xc08000,round=0xc08400;
 // Keep all code and lookup in distinct banks for the 118-round case.
 const digitCpu=0xc18000;
 for(const total of [35,53,106,118])for(const scene of Object.keys(LEAGUE_TABLE_SCREENS)){
  const code=compileLeagueHeader(base,scene,total,digitCpu,pal);
  m.set(code,entry);m.set(compileLeaguePalette({leagueVisual:visual}),pal);m.set(leagueRoundTiles(base,total),digitCpu);
  for(const completed of [0,1,total-1,total]){
   m.fill(0x55,0x7fd000,0x7fe800);m.fill(0x55,0x7e2c00,0x7e3000);put(0x7e0048,0x3200);put(0x7e1652,completed);
   const r=executeHook(m,entry,{a:0x1234,x:0x2345,y:0x3456,p:1},new Set([0x858670]));
   assert.equal(r.calls[0].target,0x858670);assert.equal(r.r.a,0x1234);assert.equal(r.r.x,0x2345);assert.equal(r.r.p,1);
   const n=Math.min(total,Math.max(1,completed+(scene==='fixtures'?1:0))),label=leagueRoundLabel(n,total),digits=String(total).length;
   const s='RODADA '+String(n).padStart(digits,' ')+'/'+total;
   assert.equal(label,s);
   const start=2+Math.floor(((scene==='standings'?14:28)-s.length)/2);
   for(const [i,c]of [...s].entries())assert.equal(read(map(start+i,4)),0x2000|(c===' '?0:c==='0'?0xc0:c.charCodeAt(0)));
   assert.equal(read(0x7fd000+2*(32+17)),0);assert.equal(read(0x7fd000+2*(32+16)),0x5555);
   assert.equal(read(map(2,9)),0x5555);assert.equal(read(0x7e0048),0x3214);
   assert.deepEqual([...m.slice(0x7e3200,0x7e3214)],[0x80,0x7f,1,0x18,0,0,0,0xd0,192,0,0x80,0x7f,1,0x18,0,8,0,0xe0,0,2]);
   for(const a of [0x7e2d00,0x7e2f00])assert.equal(read(a),0x5555);
  }
 }
});
test('independent partial visual import leaves competition rules and team data unchanged',()=>{
 validateLeagueVisual(visual);assert.throws(()=>validateLeagueVisual({...visual,style:'bad'}),/inválida/);
 const p={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],players:{},leagueVisual:visual}};
 setMegaCupFormat(p.changes,'double-round');const dest=structuredClone(p);delete dest.changes.leagueVisual;
 assert.deepEqual(importDeluxeModule(dest,'league-table-screen',exportDeluxeModule(p,'league-table-screen')),p);
 assert.equal(dest.changes.leagueVisual,undefined);assert.ok(leaguePalette(p.changes).every(([i])=>i<128));
});
test('sample pagination and final round derive from team count and format',()=>{
 for(const n of [36,54,60])for(const format of ['single-round','double-round']){
  const c=n===36?{}:{structure:{teams:Array.from({length:60},(_,i)=>({name:'Equipe '+i})),groups:Array.from({length:n/6},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
  setMegaCupFormat(c,format);const total=(n-1)*(format==='double-round'?2:1),sample=leagueTableSample(c,total);
  assert.equal(sample.total,total);assert.equal(sample.standings.length,n);assert.equal(sample.matches.length,n/2);assert.equal(sample.next,null);
  assert.equal(new Set(sample.standings.map(s=>s.team.slot)).size,n);assert.ok(sample.standings.every(s=>s.wins+s.losses===total));
 }
});
test('all three native hooks fit maximum 60-team two-leg calendar with visual customization',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),input=new Uint8Array(0x400000).fill(255);input.set(base);
 const c={structure:{teams:Array.from({length:60},(_,i)=>({name:'Equipe '+i})),groups:Array.from({length:10},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))},leagueVisual:visual};setMegaCupFormat(c,'double-round');
 const built=stageMegaCupPrototype(input,base,c);assert.equal(built.patches.length,37);
 for(const {call}of Object.values(LEAGUE_TABLE_SCREENS)){
  const pc=(call>>>16&127)*32768+(call&32767);assert.deepEqual([...base.slice(pc,pc+4)],LEAGUE_FADE_CALL);assert.equal(built.rom[pc],0x22);
 }
});

test('actual project previews all three views with native identity resources',{skip:!process.env.ISSSD_DELUXE_ROM||!process.env.ISSSD_DELUXE_MODULE_PROJECT},()=>{
 const project=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_MODULE_PROJECT,'utf8')),base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 project.changes.leagueVisual=visual;let flags=0;
 const ctx={canvas:{ownerDocument:{createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})}},fillRect(){},strokeRect(){},fillText(){},drawImage(){flags++;}};
 for(const view of ['fixtures','results','standings'])renderLeaguePreview(ctx,base,project,{view,round:53,page:8});
 assert.equal(flags,18);
});

test('custom round label moves the dynamic digits without overwriting the header',()=>{
 const base=fixture(),m=new Uint8Array(0x1000000),entry=0xc09000,pal=0xc08000,digits=0xc18000,total=53;
 const c={leagueVisual:{...visual,headings:{title:'LIGA TESTE',round:'JOGO',standings:'TABELA'}}};
 validateLeagueVisual(c.leagueVisual);assert.throws(()=>validateLeagueVisual({...visual,headings:{round:'EXCEDEU'}}),/inválida/);
 m.set(compileLeagueHeader(base,'standings',total,digits,pal,c),entry);m.set(compileLeaguePalette(c),pal);m.set(leagueRoundTiles(base,total),digits);
 m[0x7e0048]=0;m[0x7e0049]=0x32;m[0x7e1652]=42;
 executeHook(m,entry,{a:0,x:0,y:0,p:0},new Set([0x858670]));
 const expected=leagueRoundLabel(42,total,c);assert.equal(expected,'JOGO 42/53');
 const start=2+Math.floor((14-expected.length)/2);
 for(const [i,ch]of [...expected].entries()){const a=0x7fe000+2*(4*32+start+i);assert.equal(m[a]|m[a+1]<<8,0x2000|(ch===' '?0:ch.charCodeAt(0)));}
});
