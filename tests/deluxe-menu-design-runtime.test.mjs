import test from 'node:test';
import assert from 'node:assert/strict';
import {menuFrames,activeMenuScenes,MENU_SCENES,menuModelIndex,menuNavigation} from '../src/core/deluxe-menu-design-frames.mjs';
import {screenDesign} from '../src/core/deluxe-screen-designs.mjs';
import {prepareGradePages} from '../src/core/deluxe-grade-runtime.mjs';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {readFileSync} from 'node:fs';
const changes={screenDesigns:Object.fromEntries([['01','lista'],['02','tres-colunas'],['04','grade']].map(([id,layout])=>[id,{...screenDesign({},id),layout}]))};
test('menu frames are distinct, and share nonoverlapping slots with the 60 teams',async()=>{
 assert.equal(activeMenuScenes({}).length,0);
 const f=await menuFrames({changes});
 assert.equal(f.filter(Boolean).length,61);assert.ok(!f.slice(0,60).some(Boolean));
 for(const s of MENU_SCENES)for(let i=1;i<s.count;i++)assert.notDeepEqual(f[s.offset].tilemap,f[s.offset+i].tilemap);
 const p=prepareGradePages(f);assert.equal(p.frames.filter(Boolean).length,61);
});
test('native menu cursor values map to visible options and directional geometry',()=>{
 const [main,jog,league,tournament,friendly]=MENU_SCENES;
 assert.equal(friendly.nativeNavigation,true);assert.equal(friendly.variants,4);assert.deepEqual(Array.from({length:9},(_,n)=>menuModelIndex(friendly,n)),[0,1,2,3,4,5,6,7,8]);
 assert.deepEqual(Array.from({length:8},(_,n)=>menuModelIndex(main,n)),[0,2,4,6,1,3,5,7]);
 assert.deepEqual(Array.from({length:6},(_,n)=>menuModelIndex(league,n)),[0,3,1,4,2,5]);
 assert.deepEqual(Array.from({length:8},(_,n)=>menuModelIndex(tournament,n)),[0,4,1,5,2,6,3,7]);
 assert.equal(menuNavigation(main,'lista')[8],4);assert.equal(menuNavigation(jog,'tres-colunas')[24],1);
 assert.equal(menuNavigation(league,'grade')[8],1);assert.equal(menuNavigation(tournament,'faixa')[24],2);
});
test('ROM build applies all three designs and does not require grade layout',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const rom=new Uint8Array(readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom);
 p.changes.screenDesigns=changes.screenDesigns;
 const result=await buildDeluxeProject(rom,p);
 assert.deepEqual(result.appliedMenuScreens,['01','02','04']);assert.equal(result.rom.length,0x400000);
 assert.notDeepEqual(result.rom.slice(0x15f,0x163),rom.slice(0x15f,0x163));
});

test('friendly assignment distinguishes connected controller counts and preserves all native options',async()=>{const f=await menuFrames({changes});const s=MENU_SCENES.at(-1);assert.equal(s.offset,89);for(let i=0;i<9;i++){assert.ok(f[s.offset+i]);assert.notDeepEqual(f[s.offset+i].tilemap,f[s.offset+9+i].tilemap);assert.notDeepEqual(f[s.offset+9+i].tilemap,f[s.offset+27+i].tilemap);}});

test('directional navigation stays in the same row or column even with an incomplete last row',async()=>{
 const {gridNavigation,friendlyControlNavigation,nextDesignSelection,designModel,renderDesign}=await import('../src/core/deluxe-menu-design-renderer.mjs');
 const {rasterCanvas}=await import('../src/core/deluxe-grade-scene.mjs');
 const {effectiveDesign}=await import('../src/core/deluxe-screen-designs.mjs');
 for(const [count,cols] of [[9,2],[10,2],[8,2],[6,3],[8,4],[3,3]]){
  for(let i=0;i<count;i++)for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']){
   const n=gridNavigation(count,cols,i,key);assert.ok(n>=0&&n<count);
   if(['ArrowLeft','ArrowRight'].includes(key))assert.equal(Math.floor(i/cols),Math.floor(n/cols));else assert.equal(i%cols,n%cols);
  }
 }
 assert.equal(friendlyControlNavigation(8,'ArrowRight'),8);
 assert.equal(friendlyControlNavigation(7,'ArrowDown'),1);
 assert.equal(nextDesignSelection('07','duas-colunas',10,0,'ArrowRight'),1);
 assert.equal(nextDesignSelection('07','duas-colunas',10,0,'ArrowDown'),2);
 const p={changes},ctx=rasterCanvas(),m=designModel('04',p,0,'friendly'),hits=renderDesign(ctx,'04',m,effectiveDesign(changes,'04'));
 for(const i of [0,1,8])assert.equal(hits.filter(h=>h.id==='item'+i).length,1);
 for(const i of [2,3,4,5,6,7])assert.equal(hits.filter(h=>h.id==='item'+i).length,2);
});
