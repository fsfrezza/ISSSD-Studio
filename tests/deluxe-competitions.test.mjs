import test from 'node:test';
import assert from 'node:assert/strict';
import {DELUXE_SCHEMA,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {championshipTeams,validateCompetitionSettings,setChampionshipTeam,MEGACUP_SINGLE_ROUND} from '../src/core/deluxe-competitions.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import fs from 'node:fs';
const fixture=()=>{let p={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],unrelated:{x:1}}};const teams=championshipTeams(p.changes);p.changes.championshipPots=Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id));return p;};
test('Campeonato checks 32 unique regular identities and allows atomic swaps/replacements',()=>{
 const p=fixture(),c=p.changes;validateCompetitionSettings(c);
 const a=c.championshipPots[0][0],b=c.championshipPots[1][0];setChampionshipTeam(c,0,0,b);assert.equal(c.championshipPots[0][0],b);assert.equal(c.championshipPots[1][0],a);
 const free=championshipTeams(c).find(t=>!c.championshipPots.flat().includes(t.id));setChampionshipTeam(c,0,1,free.id);validateCompetitionSettings(c);
 const before=structuredClone(c);assert.throws(()=>setChampionshipTeam(c,0,1,999));assert.deepEqual(c,before);
 c.championshipPots[0][0]=c.championshipPots[0][1];assert.throws(()=>validateCompetitionSettings(c),/mais de uma/);
});
test('Campeonato module round-trips without overwriting other settings',()=>{
 const p=fixture(),module=exportDeluxeModule(p,'championship'),q=fixture();delete q.changes.championshipPots;q.changes.megaCup={...MEGACUP_SINGLE_ROUND};const result=importDeluxeModule(q,'championship',module);
 assert.deepEqual(result.changes.championshipPots,p.changes.championshipPots);
 delete result.changes.championshipPots;assert.deepEqual(result,q);
 const invalid=structuredClone(module);invalid.data.championshipPots[0][0]=invalid.data.championshipPots[0][1];assert.throws(()=>importDeluxeModule(q,'championship',invalid));
});
test('configured competitions are applied together in the normal project build',{skip:!process.env.ISSSD_DELUXE_ROM||!process.env.ISSSD_DELUXE_PROJECT},async()=>{
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const before=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_PROJECT));const after=structuredClone(before),teams=championshipTeams(after.changes);
 after.changes.championshipPots=Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id));after.changes.megaCup={...MEGACUP_SINGLE_ROUND};
 const a=await buildDeluxeProject(rom,before,{enableChampionshipRuntime:false}),b=await buildDeluxeProject(rom,after);
 assert.notDeepEqual(a.rom,b.rom);assert.deepEqual(b.pendingCompetitions,[]);assert.equal(b.megaCupApplied,true);assert.equal(b.championshipApplied,true);
});

test('reference draw keeps exactly one team from each pot in each of eight groups',async()=>{
 const {drawChampionshipGroups}=await import('../src/core/deluxe-competitions.mjs');
 const p=fixture(),pot=p.changes.championshipPots;
 for(let seed=1;seed<=20;seed++){
  let state=seed;const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const groups=drawChampionshipGroups(p.changes,rng);
  assert.equal(groups.length,8);assert.equal(new Set(groups.flat()).size,32);
  for(const group of groups)group.forEach((id,index)=>assert.ok(pot[index].includes(id)));
 }
});
test('reference MegaCup schedule: 54 regular teams, 53 distinct opponents, no secret team',async()=>{
 const {createMegaCupRounds}=await import('../src/core/deluxe-competitions.mjs');
 const structure={teams:Array.from({length:60},(_,i)=>({name:'Team '+i})),groups:Array.from({length:9},(_,i)=>Array.from({length:6},(_,j)=>i*6+j)),secret:[54,55,56,57,58,59]};
 const changes={structure,megaCup:{...MEGACUP_SINGLE_ROUND}};
 for(let seed=1;seed<=10;seed++){
  let state=seed;const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const rounds=createMegaCupRounds(changes,rng),seen=new Set();
  assert.equal(rounds.length,53);
  for(const round of rounds){assert.equal(round.length,27);assert.equal(new Set(round.flat()).size,54);
   for(const [a,b] of round){assert.ok(a!==b&&a<108&&b<108);const key=[a,b].sort((x,y)=>x-y).join(':');assert.ok(!seen.has(key));seen.add(key);}
  }
  assert.equal(seen.size,1431);
 }
});

test('MegaCup format only persists choice and dynamically derives round count; module is roster-independent',async()=>{
 const {megaCupFormatSummary,setMegaCupFormat,megaCupSettings,MEGACUP_DOUBLE_ROUND,pendingCompetitionSettings,createMegaCupRounds}=await import('../src/core/deluxe-competitions.mjs');
 const p=fixture();assert.deepEqual(megaCupSettings(p.changes),MEGACUP_DOUBLE_ROUND);
 for(const n of [36,42,48,54,60]){
  const c=n===36?{}:{structure:{teams:Array.from({length:60},(_,i)=>({name:'Team '+i})),groups:Array.from({length:n/6},(_,i)=>Array.from({length:6},(_,j)=>i*6+j))}};
  setMegaCupFormat(c,'single-round');assert.equal(megaCupFormatSummary(c).rounds,n-1);
  assert.equal(createMegaCupRounds(c).length,n-1);
  setMegaCupFormat(c,'double-round');assert.equal(megaCupFormatSummary(c).rounds,2*(n-1));
  assert.match(pendingCompetitionSettings(c)[0],new RegExp(String(2*(n-1))+' rodadas'));
  const schedule=createMegaCupRounds(c);assert.equal(schedule.length,2*(n-1));assert.deepEqual(schedule[n-1],schedule[0].map(([a,b])=>[b,a]));
  assert.deepEqual(Object.keys(c.megaCup).sort(),['format','order','secretFinal']);
  validateCompetitionSettings(c);
 }
 setMegaCupFormat(p.changes,'single-round');const payload=exportDeluxeModule(p,'megacup');
 assert.ok(!payload.roster);const q=fixture();setMegaCupFormat(q.changes,'double-round');
 const result=importDeluxeModule(q,'megacup',payload);assert.deepEqual(result,p);
 const invalid=structuredClone(payload);invalid.data.megaCup.rounds=53;assert.throws(()=>importDeluxeModule(q,'megacup',invalid));
});
