import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {COMPETITION_PRESENTATIONS,COMPETITION_FADE_HOOK,compileCompetitionMenuFade,competitionPresentationPalette,compileCompetitionPresentation,applyCompetitionPresentations,validateCompetitionPresentation,competitionExitLabel,compileCompetitionExitTiles} from '../src/core/deluxe-competition-presentation.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
const menu={style:'clean',theme:'estadio',inherit:false,colors:{background:'#153b30',border:'#ffcc44'}},defeat={style:'clean',theme:'estadio',inherit:false,colors:{background:'#153b30',text:'#ffffff',shadow:'#000000'}},changes={competitionVisuals:{menu,defeat}};
test('only verified colors are enabled and preserved art palettes excluded',()=>{
 validateCompetitionPresentation(changes.competitionVisuals);
 assert.deepEqual(competitionPresentationPalette({},'menu'),[]);
 const p=new Map(competitionPresentationPalette(changes,'menu'));assert.equal(p.get(0x11),p.get(0x1f));
 assert.ok([...p].every(([i,v])=>(i===0||i>=0x11&&i<=0x1f||i===0x7e||i===0x7f)&&v<32768));
 assert.deepEqual(competitionPresentationPalette(changes,'defeat').map(([i])=>i),[0,1,2,3]);
 assert.throws(()=>validateCompetitionPresentation({victory:menu}),/inválida/);
 assert.throws(()=>validateCompetitionPresentation({menu:{...menu,colors:{panel:'#123456'}}}),/não disponível/);
});
test('native fades and input dispatcher are retained as tail jumps with a competition mask',()=>{
 for(const [id,s] of Object.entries(COMPETITION_PRESENTATIONS)){
  const code=compileCompetitionPresentation(changes,id,0x24);assert.deepEqual([...code.slice(-4)],[0x5c,...s.before.slice(1)]);
  assert.deepEqual([...code.slice(4,11)],[0xaf,0x48,0x16,0x7e,0x89,0x24,0]);
 }
 assert.deepEqual([...compileCompetitionPresentation(changes,'menu',0x24,true).slice(-4)],[0x5c,0x53,0x81,0x85]);
 assert.deepEqual([...compileCompetitionMenuFade(changes,0x24).slice(-10)],[...COMPETITION_FADE_HOOK.before,0x5c,0xe3,0x86,0x85]);
});
test('independent partial files preserve the other scene and competition settings',()=>{
 const p={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],...changes}};
 const target=structuredClone(p);target.changes.competitionVisuals.menu={...menu,style:'original'};
 assert.deepEqual(importDeluxeModule(target,'competition-menu',JSON.parse(JSON.stringify(exportDeluxeModule(p,'competition-menu')))),p);
 assert.deepEqual(importDeluxeModule(p,'competition-defeat',JSON.parse(JSON.stringify(exportDeluxeModule(p,'competition-defeat')))),p);
});
test('verified source signatures and guarded writes, with no changes in unconfigured competitions',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),out=new Uint8Array(0x400000).fill(255);out.set(base);
 assert.deepEqual(applyCompetitionPresentations(out,base,changes,{}),[]);
 assert.deepEqual(applyCompetitionPresentations(out,base,changes,{championshipApplied:true}),['menu','defeat']);
 const pc=a=>((a>>>16)&127)*32768+(a&32767);
 assert.deepEqual([...base.slice(pc(COMPETITION_FADE_HOOK.call),pc(COMPETITION_FADE_HOOK.call)+6)],COMPETITION_FADE_HOOK.before);
 assert.equal(out[pc(COMPETITION_FADE_HOOK.call)],0x5c);
 for(const s of Object.values(COMPETITION_PRESENTATIONS)){
  assert.deepEqual([...base.slice(pc(s.call),pc(s.call)+4)],s.before);
  assert.notDeepEqual([...out.slice(pc(s.call),pc(s.call)+4)],s.before);
 }
});

test('exit label is independently saved and compiled using native three-tile allocation',()=>{
 assert.equal(competitionExitLabel({}),'SAIR');
 const c={competitionVisuals:{menu:{...menu,exitLabel:'VOLT'}}};validateCompetitionPresentation(c.competitionVisuals);
 assert.notDeepEqual(compileCompetitionExitTiles('SAIR'),compileCompetitionExitTiles('VOLT'));
 assert.equal(compileCompetitionExitTiles('SAIR').length,96);
 assert.throws(()=>validateCompetitionPresentation({menu:{...menu,exitLabel:'LONGER'}}),/Saída/);
});
