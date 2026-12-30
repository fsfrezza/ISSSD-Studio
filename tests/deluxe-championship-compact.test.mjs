import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CHAMPIONSHIP_COMPACT_TABLES,planChampionshipCompactTables,planChampionshipExpandedIdBounds,applyChampionshipDiagnostic} from '../src/core/deluxe-championship-compact.mjs';
import {CUP_HEADER_CALL,CUP_HEADER_ORIGINAL,compileCupGroupHeader,cupGroupHeading} from '../src/core/deluxe-championship-header.mjs';
import {NATIVE_MENU_FONTS} from '../src/core/deluxe-menu-fields.mjs';
import {championshipTeams} from '../src/core/deluxe-competitions.mjs';
import {executeHook} from './65816-hook-harness.mjs';
const pc=a=>((a>>>16)&127)*32768+(a&32767);
const le16=v=>[v&255,v>>>8&255];
function fixture(){
 const base=new Uint8Array(0x200000).fill(255);
 for(const t of CHAMPIONSHIP_COMPACT_TABLES){
  base.set(Array.from({length:6},(_,g)=>le16(t.base+g*t.stride/4*6)).flat(),pc(0x8b0000|t.original));
  for(const [a,op] of t.sites)base.set([op,...le16(t.original),...([0xbf,0x7f].includes(op)?[0x8b]:[])],pc(0x850000|a));
 }
 for(const [address,bytes] of [[0x85c049,[0xa9,6,0]],[0x85ca1c,[0xc9,12,0]],[0x85d92e,[0xbf,0x63,0xf5,0x8b]],[0x85d93e,[0xbf,0x69,0xf5,0x8b]],[0x85d95b,[0x64,0x22]],[0x85b73d,[0x22,0x21,0x84,0x85]],[0x85b5b5,[0xa9,1,0,0x22,1,0xc0,0x85,0x20,0xca,0xb5]],[0x85ad5b,[0xa6,0x2c,0xa5,0x26]]])base.set(bytes,pc(address));
 for(const [a,v] of [[0x85d19e,0x15],[0x85d1bc,0x1d],[0x85d1cb,0x18]])base.set([v,0],pc(a));
 base.set(CUP_HEADER_ORIGINAL,pc(CUP_HEADER_CALL));
 for(const address of [0x85c6a4,0x85c6ca])base.set([0x20,0x62,0xc1,0x98,0x0a],pc(address));
 return base;
}
test('compact tables fit all eight groups without invading the next native array',()=>{
 const base=fixture(),{tables,patches}=planChampionshipCompactTables(base);
 assert.deepEqual(tables.map(t=>t.values.length),[8,8,8,8,8]);
 assert.deepEqual(tables[0].values,[0xdc00,0xdc04,0xdc08,0xdc0c,0xdc10,0xdc14,0xdc18,0xdc1c]);
 assert.ok(tables[0].values[7]+4<=0xdc24);
 assert.ok(tables[2].values[7]+4<=0xddf3);
 assert.ok(tables[3].values[7]+24<=0xdcfc);
 assert.ok(tables[4].values[7]+20<=0xddb0);
 const bracket=patches.find(p=>p.at===pc(0x8bfeb0)).after;
 assert.equal(new Set(bracket).size,16);
 for(let g=0;g<8;g++)assert.notEqual(bracket[g]<8,bracket[g+8]<8);
 assert.equal(patches.filter(p=>p.at===pc(0x85d95b))[0].after[0],0x6b);
 base[pc(0x85cb58)]^=1;assert.throws(()=>planChampionshipCompactTables(base),/assinatura/);
});
test('diagnostic has guarded source sites and refuses collisions; selection guard only blocks non-pot teams in championship',()=>{
 const base=fixture(),teams=championshipTeams({}),changes={championshipPots:Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id))};
 const {rom,patches}=applyChampionshipDiagnostic(base,base,changes);
 const patch=patches.find(p=>p.at===pc(0x85ad5b));const addr=patch.after[1]|patch.after[2]<<8|patch.after[3]<<16;
 const memory=new Uint8Array(0x1000000);
 for(let at=0x200000;at<rom.length;at+=32768)memory.set(rom.slice(at,at+32768),0x808000|((at>>>15)<<16));
 for(const [mode,id,allowed] of [[0x205,0,true],[0x205,70,false],[0x20,70,true],[0,70,true]]){
  memory[0x7e1648]=mode&255;memory[0x7e1649]=mode>>8;memory[0x26]=id;
  const result=executeHook(memory,addr,{},new Set([0x85ad5f]));
  assert.equal(result.calls.length,allowed?1:0);
 }
 const conflict=base.slice();conflict[pc(0x8bfe60)]=0;assert.throws(()=>applyChampionshipDiagnostic(conflict,base,changes),/conflito/);
});
test('USA fixture has all the required signatures',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const base=raw.length%32768===512?raw.subarray(512):raw;
 assert.equal(planChampionshipCompactTables(base).patches.length,26);
});

test('native password restoration and final presentation retain expanded IDs, but not empty slots',()=>{
 assert.deepEqual(planChampionshipExpandedIdBounds({}),[]);
 const patches=planChampionshipExpandedIdBounds({structure:{teams:Array(60)}});
 assert.deepEqual(patches.map(p=>p.address),[0x83f96b,0x83f991,0x85d5ac,0x85d5bb]);
 assert.ok(patches.every(p=>p.after[1]===120));
 // The native password routine shifts right, then restores in place.
 // All regular runtime IDs must survive, including ID 102 from the
 // emulator regression; FF must still be restored to the empty sentinel.
 const restore=(id,bound)=>{const restored=(id>>>1)<<1;return restored>=bound?255:restored;};
 assert.equal(restore(102,0x54),255);
 for(let id=0;id<120;id+=2)assert.equal(restore(id,patches[0].after[1]),id);
 assert.equal(restore(255,patches[0].after[1]),255);
 assert.throws(()=>planChampionshipExpandedIdBounds({structure:{teams:Array(61)}}),/limite/);
});
test('expanded ID guards match original USA instructions',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const raw=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),base=raw.length%32768===512?raw.subarray(512):raw;
 for(const p of planChampionshipExpandedIdBounds({structure:{teams:Array(60)}}))
  assert.deepEqual([...base.slice(pc(p.address),pc(p.address)+2)],p.before);
});

test('group header displays A through H and preserves native routines and unrelated tiles',()=>{
 const base=fixture(),memory=new Uint8Array(0x1000000),entry=0xc09600;
 for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ '){
  const n=NATIVE_MENU_FONTS.TallMenuText[c];
  base[0x3be6a+n*2]=c===' '?0:1+c.charCodeAt(0)-65;
  base[0x3be6b+n*2]=c===' '?0:33+c.charCodeAt(0)-65;
 }
 const code=compileCupGroupHeader(base,entry);assert.ok(code.length<=0x400);
 memory.set(code,entry);
 const addr=(x,y)=>0x7fe000+2*(y*32+x),read=(x,y)=>memory[addr(x,y)]|memory[addr(x,y)+1]<<8;
 const glyph=(c,half)=>0x2000|(c===' '?0:1+c.charCodeAt(0)-65+half*32);
 for(let group=0;group<8;group++){
  memory.fill(0x55,0x7fe000,0x7fe800);
  memory[0x7e1662]=2;memory[0x7e165e]=group*2;
  const initial={a:0x1234,x:0x4567,y:0x3245,p:1,db:0x85,dp:0x1200};
  const result=executeHook(memory,entry,initial,new Set([0x85c929]));
  assert.equal(result.calls.length,1);
  for(const k of Object.keys(initial))assert.equal(result.r[k],initial[k]);
  for(const [y,text] of [[6,'COPA DO MUNDO'],[8,'   '+cupGroupHeading(group)+'   ']]){
   for(let half=0;half<2;half++)for(let i=0;i<13;i++)assert.equal(read(i+2,y+half),glyph(text[i],half));
  }
  assert.equal(read(15,6),0x5555);assert.equal(read(2,10),0x5555);
 }
 memory.fill(0x55,0x7fe000,0x7fe800);memory[0x7e1662]=2;
 memory[addr(19,8)]=0xae;memory[addr(19,8)+1]=0x21;
 executeHook(memory,entry,{},new Set([0x85c929]));
 for(const [i,c] of [...'PVED'].entries())for(let h=0;h<2;h++){
  assert.equal(read(19+i*3,8+h),glyph(' ',h));assert.equal(read(20+i*3,8+h),glyph(c,h));
 }
 memory.fill(0x55,0x7fe000,0x7fe800);memory[0x7e1662]=1;
 executeHook(memory,entry,{},new Set([0x85c929]));
 assert.ok(memory.subarray(0x7fe000,0x7fe800).every(v=>v===0x55));
});

test('both next-match flag tasks use the local slot of the current four-team group',()=>{
 const base=fixture(),teams=championshipTeams({}),changes={championshipPots:Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id))};
 const {rom}=applyChampionshipDiagnostic(base,base,changes),memory=new Uint8Array(0x1000000);
 for(const address of [0x85c6a4,0x85c6ca]){
  memory.set(rom.slice(pc(address),pc(address)+5),address);memory[address+5]=0x6b;
  for(let slot=0;slot<32;slot++)assert.equal(executeHook(memory,address,{a:slot}).r.a,(slot%4)*2);
 }
});

test('custom group palette uses only BG colors and replaces the decorative header without touching flags',async()=>{
 const {cupGroupPalette,competitionNamePalette}=await import('../src/core/deluxe-cup-group-visual.mjs');
 const base=fixture(),memory=new Uint8Array(0x1000000),entry=0xc09600;
 for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ '){
  const n=NATIVE_MENU_FONTS.TallMenuText[c];
  base[0x3be6a+n*2]=c===' '?0:1+c.charCodeAt(0)-65;
  base[0x3be6b+n*2]=c===' '?0:33+c.charCodeAt(0)-65;
 }
 const changes={cupGroupVisual:{style:'clean',theme:'estadio',inherit:false,colors:{}}};
 const code=compileCupGroupHeader(base,entry,changes);assert.ok(code.length<=0x600);
 memory.set(code,entry);memory.fill(0x55,0x7fd000,0x7fe800);memory.fill(0x55,0x7e2c00,0x7e3000);
 memory[0x7e1662]=2;memory[0x7e165e]=14;
 memory[0x7e0040]=0x12;memory[0x7e0041]=0x01;
 const r=executeHook(memory,entry,{a:123,x:321,y:456,p:1},new Set([0x85c929]));
 assert.equal(r.r.a,123);assert.equal(r.r.x,321);assert.equal(r.r.y,456);assert.equal(r.r.p,1);
 const read=a=>memory[a]|memory[a+1]<<8;
 const words=new Map([...cupGroupPalette(changes),...competitionNamePalette(changes)]);
 for(const b of [0x7e2c00,0x7e2e00])for(let i=0;i<256;i++)assert.equal(read(b+i*2),words.get(i)??0x5555);
 assert.equal(read(0x7e0040),0x8112);
 const map=(x,y)=>0x7fe000+2*(32*y+x);
 for(let y=1;y<=2;y++){
  for(let x=1;x<=18;x++)assert.equal(read(0x7fd000+2*(32*y+x)),0);
  for(const [i,c] of [...'COPA DO MUNDO'].entries())assert.equal(read(map(9+i,y)),0x2000|(c===' '?0:1+c.charCodeAt(0)-65+(y-1)*32));
  assert.equal(read(0x7fd000+2*(32*y+19)),0x5555);
 }
 assert.equal(read(map(11,8)),0x2008);assert.equal(read(map(2,10)),0x5555);
});
