import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {COMPETITION_PRESENTATIONS,COMPETITION_FADE_HOOK,compileCompetitionMenuFade,competitionPresentationPalette,compileCompetitionPresentation,applyCompetitionPresentations,validateCompetitionPresentation,competitionExitLabel,compileCompetitionExitTiles,competitionPasswordTitle} from '../src/core/deluxe-competition-presentation.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
const menu={style:'clean',theme:'estadio',inherit:false,colors:{background:'#153b30',border:'#ffcc44'}},defeat={style:'clean',theme:'estadio',inherit:false,colors:{background:'#153b30',text:'#ffffff',shadow:'#000000'}},changes={competitionVisuals:{menu,defeat}};
test('only verified colors are enabled and preserved art palettes excluded',()=>{
 validateCompetitionPresentation(changes.competitionVisuals);
 assert.deepEqual(competitionPresentationPalette({},'menu'),[]);
 const p=new Map(competitionPresentationPalette(changes,'menu'));assert.equal(p.get(0x11),p.get(0x1f));
 assert.ok([...p].every(([i,v])=>(i===0||i>=0x11&&i<=0x1f||i===0x7e||i===0x7f)&&v<32768));
 assert.deepEqual(competitionPresentationPalette(changes,'defeat').map(([i])=>i),[0,1,2,3]);
 assert.throws(()=>validateCompetitionPresentation({victory:menu}),/Celebração/);
 assert.throws(()=>validateCompetitionPresentation({menu:{...menu,colors:{panel:'#123456'}}}),/não disponível/);
});
test('native fades and input dispatcher are retained as tail jumps with a competition mask',()=>{
 for(const [id,s] of Object.entries(COMPETITION_PRESENTATIONS).filter(([,s])=>s.call)){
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
 for(const s of Object.values(COMPETITION_PRESENTATIONS).filter(s=>s.call&&s!==COMPETITION_PRESENTATIONS.password)){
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

test('password tone and timing settings are independent, guarded, and exported with their own text fields',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),out=new Uint8Array(0x400000).fill(255);out.set(base);
 const c={competitionVisuals:{password:{...menu,colors:{background:'#1a3b30'},passwordTitle:'SENHA'},victory:{...defeat,style:'original',colors:{},hold:'short',motion:'fast'},defeat:{...defeat,hold:'long'}},menuTexts:{'results-native':{data_87d75a:'VITORIA!',data_87d73a:'FIM DE JOGO'},'password-native':{data_87edd6:'SENHA'}}};
 validateCompetitionPresentation(c.competitionVisuals);
 assert.equal(competitionPasswordTitle(c),'SENHA');
 assert.throws(()=>validateCompetitionPresentation({password:{...c.competitionVisuals.password,passwordTitle:'A'.repeat(19)}}),/Senha/);
 assert.deepEqual(applyCompetitionPresentations(out,base,c,{championshipApplied:true}),['menu','defeat','password','victory']);
 const pc=a=>((a>>>16)&127)*32768+(a&32767);
 assert.deepEqual([...out.slice(pc(0x8bc205),pc(0x8bc205)+3)],[0xc9,0xe0,1]);
 assert.deepEqual([...out.slice(pc(0x8bc68e),pc(0x8bc68e)+3)],[0xc9,0xc0,0]);
 assert.deepEqual([...out.slice(pc(0x8bc51e),pc(0x8bc51e)+5)],[0xa9,2,0,0x85,0x50]);
 assert.throws(()=>validateCompetitionPresentation({victory:{...c.competitionVisuals.victory,motion:'unknown'}}),/Movimento/);
 const p={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],...c}};
 const target=structuredClone(p);delete target.changes.competitionVisuals.victory;delete target.changes.menuTexts['results-native'].data_87d75a;
 assert.deepEqual(importDeluxeModule(target,'competition-victory',exportDeluxeModule(p,'competition-victory')),p);
 assert.deepEqual(Object.keys(exportDeluxeModule(p,'competition-password').data).sort(),['competitionVisuals.password','menuTexts.password-native.data_87edd6']);
});

test('direct celebration cut is a guarded native scroll step and saved independently',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),out=new Uint8Array(0x400000).fill(255);out.set(base);
 const c={competitionVisuals:{victory:{style:'original',theme:'estadio',inherit:false,colors:{},motion:'cut'}}};
 validateCompetitionPresentation(c.competitionVisuals);
 assert.deepEqual(applyCompetitionPresentations(out,base,c,{championshipApplied:true}),['menu','victory']);
 const at=0x0b*32768+(0xc51e&32767);
 assert.deepEqual([...out.slice(at,at+5)],[0xa9,128,0,0x85,0x50]);
 assert.equal(base[at+1],1);
 const stepped=new Uint8Array(0x400000).fill(255);stepped.set(base);
 const stepChanges={competitionVisuals:{victory:{...c.competitionVisuals.victory,motion:'stepped'}}};
 validateCompetitionPresentation(stepChanges.competitionVisuals);
 assert.deepEqual(applyCompetitionPresentations(stepped,base,stepChanges,{championshipApplied:true}),['menu','victory']);
 assert.equal(stepped[at+1],8);
 assert.equal(stepped[0x0b*32768+(0xc5b7&32767)],24);
 const p={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],...c}};
 const target=structuredClone(p);delete target.changes.competitionVisuals;
 assert.deepEqual(importDeluxeModule(target,'competition-victory',exportDeluxeModule(p,'competition-victory')),p);
});
