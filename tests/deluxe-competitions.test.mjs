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
test('competition configurations pending runtime preserve exact ROM output',{skip:!process.env.ISSSD_DELUXE_ROM||!process.env.ISSSD_DELUXE_PROJECT},async()=>{
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));
 const before=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_PROJECT));const after=structuredClone(before),teams=championshipTeams(after.changes);
 after.changes.championshipPots=Array.from({length:4},(_,i)=>teams.slice(i*8,i*8+8).map(t=>t.id));after.changes.megaCup={...MEGACUP_SINGLE_ROUND};
 const a=await buildDeluxeProject(rom,before),b=await buildDeluxeProject(rom,after);
 assert.deepEqual(a.rom,b.rom);assert.equal(b.pendingCompetitions.length,2);
});
