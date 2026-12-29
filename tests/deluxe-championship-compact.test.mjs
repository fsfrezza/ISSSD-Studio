import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CHAMPIONSHIP_COMPACT_TABLES,planChampionshipCompactTables,planChampionshipExpandedIdBounds,applyChampionshipDiagnostic} from '../src/core/deluxe-championship-compact.mjs';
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
