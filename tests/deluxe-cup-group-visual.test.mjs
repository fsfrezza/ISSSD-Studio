import test from 'node:test';
import assert from 'node:assert/strict';
import {cupGroupColors,cupGroupPalette,validateCupGroupVisual,cupTableLabels,competitionNamePalette} from '../src/core/deluxe-cup-group-visual.mjs';
import {cupGroupSample} from '../deluxe-editor/cup-group-editor.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';

const config={style:'clean',theme:'estadio',inherit:false,colors:{}};
test('visual options use quantized palette and inherit from main menu without touching OBJ',()=>{
 assert.deepEqual(cupGroupPalette({}),[]);
 const changes={cupGroupVisual:{...config,inherit:true,colors:{text:'#ffffff'}},screenDesigns:{'01':{theme:'arcade',colors:{background:'#123456'}}}};
 assert.equal(cupGroupColors(changes).background,'#123456');
 assert.equal(cupGroupColors(changes).text,'#ffffff');
 const flat=new Map(cupGroupPalette(changes));
 assert.equal(flat.get(0x11),flat.get(0x1f));assert.equal(flat.get(1),0x7fff);
 assert.ok([...flat].every(([i,v])=>i<128&&v>=0&&v<32768));
 changes.cupGroupVisual.style='textured';
 const textured=new Map(cupGroupPalette(changes));
 assert.notEqual(textured.get(0x11),textured.get(0x1f));
});
test('visual settings validate and transfer without overwriting competition or roster',()=>{
 validateCupGroupVisual(config);
 for(const bad of [{...config,style:'fake'},{...config,colors:{text:'bad'}},{...config,theme:'fake'},null])assert.throws(()=>validateCupGroupVisual(bad),/inválida/);
 const project={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],megaCup:{format:'single-round',order:'random',secretFinal:false},players:{},cupGroupVisual:config}};
 const target=structuredClone(project);delete target.changes.cupGroupVisual;
 const payload=JSON.parse(JSON.stringify(exportDeluxeModule(project,'cup-group-screen')));
 assert.deepEqual(importDeluxeModule(target,'cup-group-screen',payload),project);
 assert.equal(target.changes.cupGroupVisual,undefined);
});
test('example group has four distinct teams and simulates six matches without mutating the project',()=>{
 const c={},before=structuredClone(c);
 for(let group=0;group<8;group++){
  const s=cupGroupSample(c,group,3);assert.equal(new Set(s.teams.map(t=>t.id)).size,4);
  for(const r of s.records){assert.equal(r.w+r.l+r.d,3);assert.equal(r.p,3*r.w+r.d);}
  assert.equal(s.next,null);
 }
 assert.deepEqual(c,before);
});

test('native project preview draws both table modes with project flag resources',{skip:!process.env.ISSSD_DELUXE_ROM||!process.env.ISSSD_DELUXE_MODULE_PROJECT},async()=>{
 const fs=await import('node:fs');
 const {renderCupGroupPreview}=await import('../deluxe-editor/cup-group-editor.mjs');
 const project=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_MODULE_PROJECT,'utf8'));
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM));project.changes.cupGroupVisual=config;
 let flags=0,rects=0;
 const ctx={canvas:{ownerDocument:{createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})}},fillRect(){rects++;},strokeRect(){},fillText(){},drawImage(){flags++;},save(){},restore(){},beginPath(){},rect(){},clip(){}};
 for(const view of ['matrix','standings'])renderCupGroupPreview(ctx,base,project,{group:7,completed:1,view});
 assert.ok(flags>=14);assert.ok(rects>100);
});

test('independent name color defaults to white and column labels follow the actual points-first order',()=>{
 assert.deepEqual(Object.values(cupTableLabels({})),['P','V','E','D']);
 assert.equal(cupGroupColors({}).teamName,'#ffffff');
 const settings={...config,colors:{teamName:'#00ff00'},labels:{points:'T',wins:'W',draws:'D',losses:'L'}};
 validateCupGroupVisual(settings);assert.equal(new Map(competitionNamePalette({cupGroupVisual:settings})).get(0xda),0x03e0);
 assert.deepEqual(Object.values(cupTableLabels({cupGroupVisual:settings})),['T','W','D','L']);
 assert.throws(()=>validateCupGroupVisual({...settings,labels:{wins:'WIN'}}),/Rótulo/);
});
