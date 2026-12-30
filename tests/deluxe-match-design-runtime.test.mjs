import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {preMatchRawFrames,preMatchVariants,preMatchFrameIndex,compilePreMatchHeaders,PREMATCH_SCENE,TEAM_HEADER_FIRST,TEAM_HEADER_TILES,TEAM_HEADER_REGIONS,TEAM_HEADER_BYTES} from '../src/core/deluxe-prematch-design-runtime.mjs';
import {stadiumDesignFrames,stadiumFrameIndex,STADIUM_SCENE} from '../src/core/deluxe-stadium-design-runtime.mjs';
import {prepareGradePages,allocateScene} from '../src/core/deluxe-grade-runtime.mjs';
import {screenDesign} from '../src/core/deluxe-screen-designs.mjs';
const project={changes:{screenDesigns:{'07':{...screenDesign({},'07'),layout:'duas-colunas'},'08':{...screenDesign({},'08'),layout:'painel-lateral'}},improvements:['match-hour']}};
const word=(a,i)=>a[i]|a[i+1]<<8,pc=a=>((a>>16&127)*32768)+(a&32767);
test('pre-match has two independent cursors with a single map patch per secondary selection',()=>{
 const frames=preMatchVariants(prepareGradePages(preMatchRawFrames(project)).frames,project);
 assert.equal(frames.filter(Boolean).length,164);
 for(let p=0;p<10;p++)for(let s=0;s<10;s++){const scene=frames[preMatchFrameIndex(p,s)];
  assert.deepEqual(scene.map,frames[preMatchFrameIndex(p,0)].map);
  for(const [side,r] of TEAM_HEADER_REGIONS.entries())for(let y=0;y<r.h/8;y++)for(let x=0;x<r.w/8;x++){
   const v=word(scene.map,((r.y/8+y)*32+r.x/8+x)*2);assert.equal(v&1023,TEAM_HEADER_FIRST+side*TEAM_HEADER_TILES+y*r.w/8+x);
  }
 }
 const indexes=Array.from({length:10},(_,s)=>frames[preMatchFrameIndex(0,s)].patchCell);assert.equal(new Set(indexes).size,10);
 const blank=new Uint8Array(0x400000).fill(255),packed=allocateScene(blank,frames,8),at=pc(packed.tableAt)+preMatchFrameIndex(0,7)*4,ptr=packed.out[at]|packed.out[at+1]<<8|packed.out[at+2]<<16;
 assert.equal(word(packed.out,pc(ptr)+14),indexes[7]);
});
test('native stadium state table and team identities use supplied ROM as input only',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),frames=stadiumDesignFrames(base,project);
 assert.equal(frames.filter(Boolean).length,288);assert.equal(stadiumFrameIndex(7,2,3,2),415);
 const headers=compilePreMatchHeaders(base,project);assert.deepEqual(headers.map(r=>r.length),[36,36]);
 for(const r of headers)for(const h of r)assert.equal(h.length,TEAM_HEADER_BYTES+32);
 assert.notDeepEqual(headers[0][0],headers[0][1]);
 const blank=new Uint8Array(0x400000).fill(255),packed=allocateScene(blank,frames,8,{extra:headers.flat()});
 assert.equal(packed.extraAddresses.length,72);
 for(const scene of [STADIUM_SCENE,PREMATCH_SCENE]){
  const at=(scene.bank&127)*32768+(scene.fadeCall&32767),entry=scene.fadeEntry??0x858670;
  assert.deepEqual([...base.slice(at,at+4)],[0x22,entry&255,entry>>8&255,entry>>16]);
 }
});
test('knockout variant preserves regular menu and has eleven unique positions for both cursors',()=>{
 for(const layout of ['lista','duas-colunas','painel-lateral']){
 const p=structuredClone(project);p.changes.championshipPots=[];p.changes.screenDesigns['07'].layout=layout;
 const frames=preMatchVariants(prepareGradePages(preMatchRawFrames(p)).frames,p);
 assert.equal(frames.filter(Boolean).length,285);
 assert.notEqual(preMatchFrameIndex(0,0),preMatchFrameIndex(0,0,true));
 assert.throws(()=>preMatchFrameIndex(10,10),/inválido/);
 for(let first=0;first<11;first++){
  const cells=Array.from({length:11},(_,second)=>frames[preMatchFrameIndex(first,second,true)].patchCell);
  assert.equal(new Set(cells).size,11);
 }
 }
});

test('halftime uses eight independent native menu choices and no knockout-only entries',()=>{
 for(const layout of ['lista','duas-colunas','painel-lateral']){
  const p=structuredClone(project);p.changes.screenDesigns['07'].layout=layout;
  const frames=preMatchVariants(prepareGradePages(preMatchRawFrames(p)).frames,p);
  for(let first=0;first<8;first++){
   const cells=Array.from({length:8},(_,second)=>frames[preMatchFrameIndex(first,second,false,true)].patchCell);
   assert.equal(new Set(cells).size,8);
  }
  assert.throws(()=>preMatchFrameIndex(8,0,false,true),/inválido/);
 }
});
