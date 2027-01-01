import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SCREEN_ADJUSTMENTS,screenAdjustmentEnabled,migrateScreenAdjustments,validateScreenAdjustments} from '../src/core/deluxe-screen-adjustments.mjs';
import {ADJUSTMENT_HOSTS,installScreenAdjustments} from '../deluxe-editor/screen-adjustments.mjs';
import {updateSelectionLayout} from '../deluxe-editor/selection-layout.mjs';

test('migração preserva ajustes aplicados e pendentes e os torna independentes do layout',()=>{
 const changes={selectionLayout:{mode:'mixed',secondaryFlag:true,flagAboveCrest:true,prematchCursors:false},selectionLayoutApplied:{mode:'mixed',secondaryFlag:true,flagAboveCrest:true,statisticsLayout:false}};
 migrateScreenAdjustments(changes);
 assert.deepEqual(changes.screenAdjustments.prematchCursors,{enabled:true,draft:false});
 assert.deepEqual(changes.screenAdjustments.statisticsLayout,{enabled:false,draft:false});
 assert.equal(changes.selectionLayout.prematchCursors,undefined);
 assert.equal(changes.selectionLayoutApplied.statisticsLayout,undefined);
 const next=updateSelectionLayout({changes},{mode:'classic',flagAboveCrest:false});
 next.changes.selectionLayoutApplied=next.changes.selectionLayout;
 assert.equal(screenAdjustmentEnabled(next.changes,'introFlags'),true);
 assert.equal(screenAdjustmentEnabled(next.changes,'statisticsLayout'),false);
 assert.deepEqual(next.changes.screenAdjustments,changes.screenAdjustments);
 const clean={};migrateScreenAdjustments(clean);clean.selectionLayoutApplied={mode:'mixed',flagAboveCrest:true};
 assert.ok(Object.keys(SCREEN_ADJUSTMENTS).every(k=>!screenAdjustmentEnabled(clean,k)));
 assert.throws(()=>validateScreenAdjustments({bad:{enabled:true,draft:true}}));
});

test('os seis ajustes aparecem apenas nos cinco painéis de destino e podem ser aplicados separadamente',async()=>{
 const html=fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8'),selection=fs.readFileSync(new URL('../deluxe-editor/selection-layout.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(selection,/Ajustes em outras telas|screenOptions/);
 for(const [panel,id] of Object.entries(ADJUSTMENT_HOSTS)){assert.match(html,new RegExp('data-page="'+panel+'"'));assert.match(html,new RegExp('<section[^>]+data-panel="'+panel+'"[^>]*>[\\s\\S]*?id="'+id+'"'));assert.equal(html.split('id="'+id+'"').length-1,1);}
 class El{constructor(tag){this.tag=tag;this.children=[];}append(...children){this.children.push(...children);}setAttribute(k,v){this[k]=v;}}
 const hosts=Object.fromEntries(Object.values(ADJUSTMENT_HOSTS).map(id=>[id,new El('div')]));
 const project={changes:{structure:{teams:[]}}};migrateScreenAdjustments(project.changes);
 const file=new Uint8Array(),builds=[];
 installScreenAdjustments({getProject:()=>project,getFile:()=>file,build:async(f,p)=>{builds.push(p);},onStatus:()=>{},doc:{getElementById:id=>hosts[id],createElement:tag=>new El(tag),createTextNode:t=>t}});
 const find=(root,tag)=>root.children.flatMap(c=>typeof c==='string'?[]:[...(c.tag===tag?[c]:[]),...find(c,tag)]);
 const total=Object.values(hosts).flatMap(h=>find(h,'input'));
 assert.equal(total.length,6);
 const intro=hosts.screenAdjustmentIntro;
 const flag=find(intro,'input')[0],apply=find(intro,'button')[0];
 for(const checked of [true,false]){
  flag.checked=checked;flag.onchange();
  assert.equal(apply.disabled,false);
  apply.onclick();
  assert.equal(screenAdjustmentEnabled(project.changes,'introFlags'),checked);
  assert.equal(apply.disabled,true);
  assert.equal(builds.length,0);
 }
 const host=hosts.screenAdjustmentPrematch;const box=find(host,'input')[0],button=find(host,'button')[0];
 assert.equal(box.checked,false);box.checked=true;box.onchange();assert.equal(screenAdjustmentEnabled(project.changes,'prematchCursors'),false);
 await button.onclick();assert.equal(builds.length,0);assert.equal(screenAdjustmentEnabled(project.changes,'prematchCursors'),true);
 assert.ok(Object.keys(SCREEN_ADJUSTMENTS).filter(k=>k!=='prematchCursors').every(k=>!screenAdjustmentEnabled(project.changes,k)));
});


test('screenOptions da versão local é migrado com estados aplicados e pendentes separados',()=>{
 const old={screenOptions:{prematchCursors:{applied:true,draft:false},handicapHeader:false,statisticsLayout:{enabled:false,draft:true},introFlags:true},screenAdjustments:{prematchCursors:{enabled:false,draft:false}}};
 migrateScreenAdjustments(old,{strictLegacy:true});
 assert.equal(old.screenOptions,undefined);
 assert.deepEqual(old.screenAdjustments.prematchCursors,{enabled:true,draft:false});
 assert.deepEqual(old.screenAdjustments.statisticsLayout,{enabled:false,draft:true});
 assert.deepEqual(old.screenAdjustments.introFlags,{enabled:true,draft:true});
 const once=structuredClone(old);migrateScreenAdjustments(old,{strictLegacy:true});assert.deepEqual(old,once);
 const split={screenOptions:{applied:{prematchCursors:true},draft:{prematchCursors:false}}};migrateScreenAdjustments(split,{strictLegacy:true});assert.deepEqual(split.screenAdjustments.prematchCursors,{enabled:true,draft:false});
 const separate={screenOptions:{prematchCursors:false,handicapHeader:true},screenOptionsApplied:{prematchCursors:true,handicapHeader:false}};
 migrateScreenAdjustments(separate,{strictLegacy:true});assert.deepEqual(separate.screenAdjustments.prematchCursors,{enabled:true,draft:false});assert.deepEqual(separate.screenAdjustments.handicapHeader,{enabled:false,draft:true});assert.equal(separate.screenOptions,undefined);assert.equal(separate.screenOptionsApplied,undefined);
 const partlyMigrated={screenAdjustments:{prematchCursors:{enabled:false,draft:false}},screenOptionsApplied:{prematchCursors:true}};migrateScreenAdjustments(partlyMigrated,{strictLegacy:true});assert.deepEqual(partlyMigrated.screenAdjustments.prematchCursors,{enabled:true,draft:false});
 const invalid={screenOptions:{unknownOption:true}};migrateScreenAdjustments(invalid);assert.deepEqual(invalid.screenOptions,{unknownOption:true});assert.throws(()=>migrateScreenAdjustments(invalid,{strictLegacy:true}),/unknownOption/);
});

test('ROM real aceita screenOptions legado e produz o mesmo binário que o formato oficial', {skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {createDeluxeProject,buildDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),legacy=await createDeluxeProject(rom);
 legacy.changes.screenOptions={prematchCursors:false,handicapHeader:false,statisticsLayout:false,teamAbbreviations:false,extraTimeLabels:false,introFlags:false};
 legacy.changes.screenOptionsApplied={...legacy.changes.screenOptions,prematchCursors:true};
 const canonical=structuredClone(legacy);migrateScreenAdjustments(canonical.changes,{strictLegacy:true});
 const fromLegacy=await buildDeluxeProject(rom,legacy),fromCanonical=await buildDeluxeProject(rom,canonical);
 assert.deepEqual(fromLegacy.rom,fromCanonical.rom);assert.ok(legacy.changes.screenOptions);assert.ok(legacy.changes.screenOptionsApplied);assert.deepEqual(canonical.changes.screenAdjustments.prematchCursors,{enabled:true,draft:false});
});
