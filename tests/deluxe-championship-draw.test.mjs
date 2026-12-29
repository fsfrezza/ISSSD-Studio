import test from 'node:test';
import assert from 'node:assert/strict';
import {championshipTeams} from '../src/core/deluxe-competitions.mjs';
import {compileChampionshipDraw,championshipRuntimePots} from '../src/core/deluxe-championship-draw.mjs';
import {executeHook} from './65816-hook-harness.mjs';
const changes={structure:{teams:Array.from({length:60},(_,i)=>({name:'T'+i})),groups:Array.from({length:9},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
const teams=championshipTeams(changes);
changes.championshipPots=Array.from({length:4},(_,i)=>teams.filter((_,j)=>j%5!==1).slice(i*8,i*8+8).map(t=>t.id));
const pots=championshipRuntimePots(changes);
const table=0xc08000,code=0xc09000,work=0x7edc00;
const compiled=compileChampionshipDraw(changes,table,work);
const memory=new Uint8Array(0x1000000);
memory.set(compiled.table,table);memory.set(compiled.code,code);
const read=a=>memory[a]|memory[a+1]<<8;
test('65816 draw: every pot represented in eight groups, all 32 IDs, selected group, preserved state',()=>{
 const unique=new Set();
 for(let seed=0;seed<128;seed++)for(const player of pots.flat()){
  const initial={a:seed,x:player,y:0xabcd,p:seed%2?9:0,db:0x8b};
  memory.fill(0x55,work-1,work+69);
  const r=executeHook(memory,code,initial).r;
  for(const k of ['a','x','y','p','db'])assert.equal(r[k],initial[k],k);
  const groups=Array.from({length:8},(_,g)=>Array.from({length:4},(_,p)=>read(work+g*8+p*2)));
  assert.equal(new Set(groups.flat()).size,32);
  groups.forEach(g=>g.forEach((id,p)=>assert.ok(pots[p].includes(id))));
  assert.ok(groups[read(compiled.playerGroup)].includes(player));
  assert.equal(memory[work-1],0x55);assert.equal(memory[work+68],0x55);
  unique.add(groups.flat().join(','));
 }
 assert.equal(unique.size,128);
});
test('ineligible ID leaves draw and seed untouched, never replaces a team',()=>{
 const player=teams.map(t=>t.slot*2).find(id=>!pots.flat().includes(id));
 memory.fill(0x55,work,work+68);
 executeHook(memory,code,{a:123,x:player});
 assert.equal(read(compiled.playerGroup),65535);assert.ok(memory.slice(work,work+66).every(v=>v===0x55));
});
test('bounds and bad settings are rejected',()=>{
 assert.throws(()=>compileChampionshipDraw(changes,0xc0fff0,work));
 assert.throws(()=>compileChampionshipDraw(changes,table,0x7efff0));
 assert.throws(()=>compileChampionshipDraw({},table,work));
});
test('three group matchdays, 48 matches, and native-ranked qualifiers reach final without rematches before final',async()=>{
 const {championshipGroupRounds,championshipRoundOf16,championshipAdvanceKnockout}=await import('../src/core/deluxe-championship-draw.mjs');
 const groups=Array.from({length:8},(_,g)=>pots.map(p=>p[g]));
 const rounds=championshipGroupRounds(groups);
 assert.equal(rounds.length,3);const pairs=new Set();
 for(const round of rounds){assert.equal(round.length,16);assert.equal(new Set(round.flat()).size,32);for(const m of round){assert.ok(groups.some(g=>m.every(id=>g.includes(id))));pairs.add([...m].sort().join(','));}}
 assert.equal(pairs.size,48);
 const ranked=groups.map(g=>[g[2],g[1],g[3],g[0]]);
 let matches=championshipRoundOf16(groups,ranked);assert.equal(matches.length,8);
 assert.deepEqual(new Set(matches.flat()),new Set(ranked.flatMap(g=>g.slice(0,2))));
 for(const g of ranked){assert.notEqual(matches.slice(0,4).some(m=>m.includes(g[0])),matches.slice(0,4).some(m=>m.includes(g[1])));}
 const broken=structuredClone(ranked);[broken[0][0],broken[1][0]]=[broken[1][0],broken[0][0]];
 assert.throws(()=>championshipRoundOf16(groups,broken));
 assert.throws(()=>championshipAdvanceKnockout(matches,Array(8).fill(999)));
 for(const expected of [4,2,1,0]){const winners=matches.map(m=>m[0]);const next=championshipAdvanceKnockout(matches,winners);assert.equal(next.matches.length,expected);if(!expected)assert.equal(next.champion,winners[0]);matches=next.matches;}
});
test('configured real project uses stable team identities, not displayed ordering',{skip:!process.env.ISSSD_DELUXE_PROJECT},async()=>{
 const fs=await import('node:fs');const project=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_PROJECT,'utf8'));
 const c=project.changes;
 c.championshipPots=[[8,0,9,4,2,1,30,31],[32,35,38,40,17,6,11,7],[33,10,12,13,15,3,29,24],[50,34,22,23,21,27,28,25]];
 const p=championshipRuntimePots(c),roster=championshipTeams(c);
 assert.equal(new Set(p.flat()).size,32);
 assert.equal(p[0][0],roster.find(t=>t.name==='ALEMANHA').slot*2);
 assert.equal(p[0][6],roster.find(t=>t.name==='BRASIL').slot*2);
 assert.ok(!p.flat().includes(roster.find(t=>t.name==='AUSTRÁLIA').slot*2));
 const real=compileChampionshipDraw(c,table,work);memory.set(real.table,table);memory.set(real.code,code);
 for(const player of p.flat()){
  executeHook(memory,code,{a:2026,x:player});
  const drawn=Array.from({length:8},(_,g)=>Array.from({length:4},(_,i)=>read(work+g*8+i*2)));
  assert.ok(drawn[read(real.playerGroup)].includes(player));
  for(const group of drawn)group.forEach((id,i)=>assert.ok(p[i].includes(id)));
 }
});
