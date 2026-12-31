import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyNameRuntime} from '../src/core/deluxe-name-runtime.mjs';
import {lowerOptions,miniGlyph,applyLowerHud} from '../src/core/deluxe-lower-hud.mjs';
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
 const root=node('matchHuds');root.querySelectorAll=()=>[box];root.querySelector=node;
 globalThis.document={getElementById:node};globalThis.Image=class {};
 try{
  const project={changes:{screenDesigns:{scoreboard:{layout:'original'}}}};
  const refresh=installMatchHuds(()=>project,()=>{},()=>{});
  refresh();box.checked=true;listeners.compactinput();
  assert.equal(project.changes.lowerHud.compact,true);
  node('internalNames').checked=true;listeners.internalNameschange();
  node('[data-reset]').onclick();
  assert.deepEqual(project.changes,{internalNames:true,screenDesigns:{scoreboard:{layout:'original'}}});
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
