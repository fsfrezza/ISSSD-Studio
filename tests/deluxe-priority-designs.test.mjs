import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DESIGN_SCREENS,screenDesign,effectiveDesign,writeScreenDesign,pendingPriorityDesigns} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign,nextDesignSelection,textLayers} from '../src/core/deluxe-menu-design-renderer.mjs';
import {SCENARIO_STARS} from '../src/core/deluxe-priority-designs.mjs';
import {rasterCanvas} from '../src/core/deluxe-grade-scene.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
const fixture=()=>({schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{improvements:[],strategyTexts:{}}});
test('priority menus keep every choice and preserve custom layers through save and module transfer',()=>{
 const p=fixture(),other=fixture();other.changes.internalTitle='KEEP';
 for(const id of ['options','rules','scenarios']){
  let model=designModel(id,p);assert.equal(model.items.length,{options:5,rules:6,scenarios:13}[id]);
  if(id==='rules')assert.deepEqual(model.rows.map(r=>r[1].length),[2,2,2,2,4,0]);
  if(id==='options')assert.deepEqual(model.rows.map(r=>r[1].length),[5,3,2,0,0]);
  for(const layout of ['optimized',...DESIGN_SCREENS[id].layouts,'personalizada']){
   const l=textLayers(model).find(q=>q.id==='item0');
   writeScreenDesign(p.changes,id,{...screenDesign(p.changes,id),layout,font:'Century Gothic',positions:{[l.id]:{x:23,y:41,size:9,align:'left'}}});
   const ctx=rasterCanvas();assert.ok(renderDesign(ctx,id,model,effectiveDesign(p.changes,id),null).length>5);
  }
  const next=importDeluxeModule(other,id,JSON.parse(JSON.stringify(exportDeluxeModule(p,id))));
  assert.deepEqual(next.changes.screenDesigns[id],p.changes.screenDesigns[id]);assert.equal(next.changes.internalTitle,'KEEP');
 }
 assert.deepEqual(pendingPriorityDesigns(p.changes),['options','rules','scenarios']);
});
test('scenario navigation follows rows and columns and reaches exit',()=>{
 for(const [layout,cols] of [['grade',3],['quatro-colunas',4]]){
  assert.equal(nextDesignSelection('scenarios',layout,13,0,'ArrowRight'),1);
  assert.equal(nextDesignSelection('scenarios',layout,13,0,'ArrowDown'),cols);
  assert.equal(nextDesignSelection('scenarios',layout,13,cols,'ArrowUp'),0);
  assert.equal(nextDesignSelection('scenarios',layout,13,11,'ArrowDown'),12);
 }
 assert.equal(SCENARIO_STARS.length,12);
});
test('scenario preview reads actual native data and reflects draft edits',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),p=fixture(),model=designModel('scenarios',p,0,'league',{base});
 assert.equal(model.scenario.score1,1);assert.equal(model.scenario.score2,2);
 const edited={...model.scenario,score1:3,description:'NOVO'};
 const draft=designModel('scenarios',p,0,'league',{base,scenarioDraft:{index:0,value:edited}});
 assert.match(draft.layers.find(l=>l.id==='row0').text,/3 – 2/);assert.equal(draft.layers.find(l=>l.id==='description').text,'NOVO');
});
