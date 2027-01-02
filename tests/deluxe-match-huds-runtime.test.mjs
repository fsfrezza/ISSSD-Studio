import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyNameRuntime} from '../src/core/deluxe-name-runtime.mjs';
import {lowerWindowTable,lowerOptions,miniGlyph,applyLowerHud} from '../src/core/deluxe-lower-hud.mjs';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {installMatchHuds} from '../deluxe-editor/match-huds.mjs';

test('HUD compacto mantém os pixels nas três colunas de cada letra',()=>{
 for(const font of ['pixel','round','thin'])for(const size of [6,7,8]){
  const glyph=miniGlyph('A',lowerOptions({lowerHud:{font,size}}));
  assert.equal(glyph.length,8);
  assert.equal(glyph.filter(Boolean).length,size);
  assert.ok(glyph.every(row=>!(row&~14)));
 }
 for(const key of ['limit','color','size','font','visible'])
  assert.throws(()=>lowerOptions({lowerHud:{[key]:'???'}}));
});
test('HUDs altera somente as opções da partida e restaura sem perder o placar',()=>{
 const previous=[globalThis.document,globalThis.Image];
 const controls={},listeners={};
 const node=k=>controls[k]??=( {addEventListener(type,fn){listeners[k+type]=fn;}} );
 const box=node('compact');box.type='checkbox';box.dataset={lower:'compact'};
 const sliders=['nameOpacity','radarOpacity'].map(lower=>Object.assign(node(lower),{type:'range',dataset:{lower},nextElementSibling:{}}));
 const root=node('matchHuds');root.querySelectorAll=()=>[box,...sliders];root.querySelector=node;
 globalThis.document={getElementById:node};globalThis.Image=class {};
 try{
  const project={changes:{screenDesigns:{scoreboard:{layout:'original'}}}};
  const refresh=installMatchHuds(()=>project,()=>{},()=>{});
  refresh();
  assert.equal(node('conditionFaces').checked,false);
  node('conditionFaces').checked=true;listeners.conditionFaceschange();
  assert.deepEqual(project.changes.conditionFaces,true);
  node('conditionFaces').checked=false;listeners.conditionFaceschange();
  assert.ok(!('conditionFaces' in project.changes));
  for(const [i,slider] of sliders.entries()){
   slider.value=String(i*75);listeners[slider.dataset.lower+'input']();
   assert.equal(slider.nextElementSibling.textContent,i*75+'%');
  }
  assert.equal(project.changes.lowerHud.back,false);
  assert.equal(project.changes.lowerHud.radarBack,true);
  sliders[0].value='50';listeners.nameOpacityinput();
  assert.equal(project.changes.lowerHud.back,true);
  assert.equal(project.changes.lowerHud.radarOpacity,75);
  box.checked=true;listeners.compactinput();
  assert.equal(project.changes.lowerHud.compact,true);
  node('internalNames').checked=true;listeners.internalNameschange();
  node('[data-reset]').onclick();
  assert.deepEqual(project.changes,{internalNames:true,screenDesigns:{scoreboard:{layout:'original'}}});
  project.changes.players={'0:0':{name:'ALBUQUERQUES'}};
  node('internalNames').checked=false;listeners.internalNameschange();
  assert.equal(node('internalNames').checked,false);
  assert.equal(project.changes.internalNames,undefined);
  assert.equal(project.changes.players['0:0'].name,'ALBUQUERQUES');
 }finally{[globalThis.document,globalThis.Image]=previous;}
});
const fixture=process.env.ISSSD_DELUXE_ROM;
test('Deluxe USA com HUD e SRAM passa pelo ciclo de projeto sem modificar a base',{skip:!fixture},async()=>{
 const source=new Uint8Array(fs.readFileSync(fixture)),before=source.slice();
 const p=await createDeluxeProject(source);
 p.changes.internalNames=true;
 p.changes.lowerHud={back:false,compact:true,color:'#ffdd00',limit:12,radarWidth:88};
 const {rom}=await buildDeluxeProject(source,JSON.parse(JSON.stringify(p)));
 assert.deepEqual(source,before);
 assert.equal(rom.length,source.length);
 assert.deepEqual([...rom.slice(0x7fd6,0x7fd9)],[2,11,4]);
 assert.deepEqual([...rom.slice(0xe838,0xe83a)],[84,171]);
 assert.equal(rom[0x4b80],0x5c);
 assert.equal(rom[0x4f4a],0x70);
 assert.equal(rom[0x121cc4],0x22);
 assert.equal(rom.reduce((a,b)=>a+b,0)&65535,rom[0x7fde]+256*rom[0x7fdf]);
 assert.throws(()=>applyNameRuntime(rom.slice(),p.changes));
 assert.throws(()=>applyNameRuntime(source.slice(),{internalNames:true,structure:{}}));
 const occupied=source.slice();occupied[0x17e400]=0;
 assert.throws(()=>applyLowerHud(occupied,p.changes));
 const other=source.slice();applyLowerHud(other,{lowerHud:{back:false}});
 assert.equal(other[0x7fd8],0);assert.equal(other[0x4b80],source[0x4b80]);
});

test('12 letras via projeto: registros separados, limites e proteção das áreas compartilhadas',{skip:!fixture},async()=>{
 const source=new Uint8Array(fs.readFileSync(fixture));
 const project=await createDeluxeProject(source);
 project.changes.players={'0:0':{name:'ALBUQUERQUES'},'35:19':{name:'ROBERTO LIMA'}};
 const off=(await buildDeluxeProject(source,JSON.parse(JSON.stringify(project)))).rom;
 assert.deepEqual(off.slice(0x51b28,0x51b2c),source.slice(0x51b28,0x51b2c));
 assert.equal(off[0x29a44],0x22);
 project.changes.internalNames=true;
 project.changes.lowerHud={compact:true};
 const {rom}=await buildDeluxeProject(source,JSON.parse(JSON.stringify(project)));
 const {encodeTallMenuChar}=await import('../src/core/plus-player-name.mjs');
 for(const [i,name] of [[0,'ALBUQUERQUES'],[719,'ROBERTO LIMA']]){
  const at=0x184400+i*12;
  assert.deepEqual(off.slice(at,at+12),rom.slice(at,at+12));
  assert.deepEqual([...rom.slice(at,at+12)],Array.from(name,encodeTallMenuChar));
  assert.deepEqual([...rom.slice(0x3818e+i*8,0x38196+i*8)],Array.from(name.slice(0,8),encodeTallMenuChar));
 }
 assert.equal(rom[0x29a44],0x22);
 assert.deepEqual(rom.slice(0x38196,0x3819e),source.slice(0x38196,0x3819e));
 project.changes.players['35:19'].name='ABCDEFGHIJKLM';
 await assert.rejects(()=>buildDeluxeProject(source,project),/12/);
 const occupied=source.slice();occupied[0x184400]=0;
 assert.throws(()=>applyNameRuntime(occupied,{internalNames:true}),/ocupada/);
});
import {hudColors,conditionColors,stretch} from '../src/core/deluxe-lower-hud.mjs';

test('HUD de 12 px separa as cinco condições e inverte as duas cores',()=>{
 const opts={size:12,compact:true,shadowMode:'dynamic'};
 const v=lowerOptions({lowerHud:opts});
 assert.equal(new Set(conditionColors).size,5);
 conditionColors.forEach((c,i)=>{
  assert.deepEqual(hudColors(v,i),['#ffffff',c]);
  assert.deepEqual(hudColors({...v,invert:true},i),[c,'#ffffff']);
 });
 assert.deepEqual(hudColors({...v,shadowMode:'none',invert:true},0),[v.color,v.shadow]);
 assert.equal(stretch(0xf0),0xfc);
 assert.throws(()=>lowerOptions({lowerHud:{shadowMode:'other'}}));
});
import {faceFrame,applyConditionFaces} from '../src/core/deluxe-hud-faces.mjs';
test('As cinco condições animam independentemente em quatro blocos de 2 bpp',()=>{
 for(let i=0;i<5;i++){
  const frames=Array.from({length:12},(_,f)=>faceFrame(i,f));
  assert.ok(frames.every(frame=>frame.length===64&&frame.some(Boolean)));
  assert.ok(new Set(frames.map(String)).size>=2);
 }
});
test('Carinhas são opcionais e não sobrescrevem tabelas ocupadas',{skip:!fixture},async()=>{
 const rom=new Uint8Array(fs.readFileSync(fixture));
 const p=await createDeluxeProject(rom);
 p.changes.conditionFaces=false;
 assert.deepEqual((await buildDeluxeProject(rom,p)).rom,rom);
 p.changes.conditionFaces=true;
 const out=(await buildDeluxeProject(rom,JSON.parse(JSON.stringify(p)))).rom;
 for(const pc of [0x4aa4,0x4b17])assert.equal(out[pc],0x22);
 assert.equal(out[0x4b80],rom[0x4b80]);
 const used=rom.slice();used[0xdea80]=0;used[0x365c0]=0;
 assert.throws(()=>applyConditionFaces(used,p.changes),/ocupada/);
 assert.equal(used[0x4aa4],rom[0x4aa4]);
});

test('60 equipes mantêm nomes na SRAM separada e carinhas fora das tabelas',{skip:!fixture},()=>{
 const raw=new Uint8Array(fs.readFileSync(fixture)),out=new Uint8Array(0x400000).fill(255);
 out.set(raw.slice(raw.length%32768));
 const teams=Array.from({length:60},(_,i)=>({name:'TEAM '+i}));
 const changes={structure:{teams},internalNames:true,conditionFaces:true,improvements:['password-save'],players:{'59:19':{name:'TEST'}}};
 for(let i=0;i<60;i++)out.set([i*160&255,(0x8000+i*160)>>8],0x176500+i*2);
 out.set([0,0xe5,0xae],0x121cc8);
 for(const at of [0x4f3c,0x4f5f])out[at+14]=0xc0;
 out[0x7fd6]=2;out[0x7fd8]=3;out[0x7828]=8;
 out[0xdea80]=0;out[0x365c0]=0;
 applyNameRuntime(out,changes);
 applyConditionFaces(out,changes);
 assert.equal(out[0x7fd8],6);
 assert.equal(out[0x7828],8);
 assert.equal(out[0x4f4a],0x71);
 assert.equal(out[0x4f6d],0x71);
 assert.equal(out[0x4aa7],0xb0);
 assert.ok(out.slice(0x228000+1199*12,0x228000+1200*12).some(v=>v&&v!==255));
});

test('HUD mantém coberturas independentes nos dois lados e no minimapa',()=>{
 for(const nameOpacity of [0,25,50,75,100])for(const radarOpacity of [0,25,50,75,100]){
  const rows=lowerWindowTable(lowerOptions({lowerHud:{nameOpacity,radarOpacity}}));
  const count=x=>Array.from({length:56},(_,y)=>[11+y*4,13+y*4].some(i=>rows[i]<=x&&x<=rows[i+1])).filter(Boolean).length;
  assert.equal(count(16),16*nameOpacity/100);
  assert.equal(count(239),count(16));
  assert.equal(count(128),56*radarOpacity/100);
 }
 for(const value of [-1,101,NaN,'50'])assert.throws(()=>lowerOptions({lowerHud:{nameOpacity:value}}));
});
