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
 for(const [layout,cols] of [['grade',3],['quatro-colunas',4],['jornal',4]]){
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
test('native priority state indexing covers every cursor and settings combination',async()=>{
 const {priorityFrameState,SCENARIO_SCENE,OPTIONS_SCENE,RULES_SCENE,activeMenuScenes}=await import('../src/core/deluxe-menu-design-frames.mjs');
 assert.equal(SCENARIO_SCENE.offset+SCENARIO_SCENE.count,OPTIONS_SCENE.offset);
 assert.equal(OPTIONS_SCENE.offset+OPTIONS_SCENE.count,RULES_SCENE.offset);
 assert.equal(new Set(Array.from({length:200},(_,n)=>JSON.stringify(priorityFrameState('options',n,{improvements:['one-minute']})))).size,200);
 assert.equal(new Set(Array.from({length:384},(_,n)=>JSON.stringify(priorityFrameState('rules',n)))).size,384);
 assert.deepEqual(priorityFrameState('options',40+2*8+2+1),{selected:0,sim:{row0:2,row1:1,row2:1}});
 assert.deepEqual(priorityFrameState('rules',64+63),{selected:0,sim:{row0:1,row1:1,row2:1,row3:1,row4:3}});
 const p=fixture();for(const id of ['options','rules','scenarios'])writeScreenDesign(p.changes,id,{...screenDesign(p.changes,id),layout:'optimized'});
 assert.deepEqual(activeMenuScenes(p.changes).map(s=>s.id),['scenarios','options','rules']);
 assert.deepEqual(pendingPriorityDesigns(p.changes,['scenarios','options','rules']),[]);
});
test('all priority designs compile together without requiring the grade',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {createDeluxeProject,buildDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),p=await createDeluxeProject(rom);
 for(const id of ['options','rules','scenarios'])writeScreenDesign(p.changes,id,{...screenDesign(p.changes,id),layout:id==='scenarios'?'quatro-colunas':'compacto'});
 const result=await buildDeluxeProject(rom,p);
 assert.deepEqual(result.appliedMenuScreens,['scenarios','options','rules']);
 assert.equal(result.rom.length,0x400000);
 assert.deepEqual(pendingPriorityDesigns(p.changes,result.appliedMenuScreens),[]);
});
test('stable menu slots preserve rendered pixels across mutually exclusive tiles',async()=>{
 const {prepareGradePages}=await import('../src/core/deluxe-grade-runtime.mjs');
 const {menuFrames,OPTIONS_SCENE}=await import('../src/core/deluxe-menu-design-frames.mjs');
 const p=fixture();writeScreenDesign(p.changes,'options',{...screenDesign(p.changes,'options'),layout:'compacto'});
 writeScreenDesign(p.changes,'01',{...screenDesign(p.changes,'01'),layout:'lista'});
 writeScreenDesign(p.changes,'rules',{...screenDesign(p.changes,'rules'),layout:'compacto'});
 const frames=await menuFrames(p),families=frames.map((_,i)=>i<OPTIONS_SCENE.offset?1:i<OPTIONS_SCENE.offset+OPTIONS_SCENE.count?112:113),normal=prepareGradePages(frames,families).frames,stable=prepareGradePages(frames,families,0,new Set([1,112,113])).frames;
 for(let i=0;i<frames.length;i++){if(!frames[i])continue;
  const a=normal[i],b=stable[i];assert.ok(b.count<=384);
  assert.deepEqual(a.palette,b.palette);
  for(let j=0;j<a.map.length;j+=2){
   const x=a.map[j]|a.map[j+1]<<8,y=b.map[j]|b.map[j+1]<<8;
   assert.equal(x&0xfc00,y&0xfc00);
   assert.deepEqual(a.bytes.slice((x&1023)*32,((x&1023)+1)*32),b.bytes.slice((y&1023)*32,((y&1023)+1)*32));
  }
 }
});
test('real project compiles all priority and existing designs together in 4 MiB',{skip:!process.env.ISSSD_DELUXE_ROM||!process.env.ISSSD_DELUXE_PROJECT},async()=>{
 const {buildDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),p=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_PROJECT));
 for(const id of ['options','rules','scenarios'])writeScreenDesign(p.changes,id,{...screenDesign(p.changes,id),layout:id==='scenarios'?'quatro-colunas':'compacto'});
 const {RULES_GRAPHIC_PORTUGUESE}=await import('../src/core/deluxe-menu-text.mjs');
 (p.changes.menuTexts??={})['rules-native']={...RULES_GRAPHIC_PORTUGUESE};
 const result=await buildDeluxeProject(rom,p);
 for(const id of ['options','rules','scenarios'])assert.ok(result.appliedMenuScreens.includes(id));
 assert.equal(result.rom.length,0x400000);
});

test('scenario layouts remain within the 384-tile budget at large font sizes',async()=>{
 const {renderScenarioWithinBudget}=await import('../src/core/deluxe-scenario-renderer.mjs');
 const base=process.env.ISSSD_DELUXE_ROM?new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)):null;
 const p=fixture();
 for(const layout of ['grade','quatro-colunas','jornal']){
  writeScreenDesign(p.changes,'scenarios',{...screenDesign(p.changes,'scenarios'),layout,theme:layout==='jornal'?'jornal':'classico',font:layout==='jornal'?'Georgia':'Courier New',size:140});
  for(let i=0;i<13;i++){
   const d=effectiveDesign(p.changes,'scenarios'),m=designModel('scenarios',p,i,'league',{base});
   const result=renderScenarioWithinBudget(rasterCanvas(),m,d,null);
   assert.ok(result.frame.count<=384);
   assert.equal(result.hit.filter(h=>/^item(?:[0-9]|1[012])$/.test(h.id)).length,13);
   assert.equal(p.changes.screenDesigns.scenarios.size,140);
  }
 }
});

test('rules draw three distinct referee busts with fixed portrait colors and retain the four native choices',async()=>{
 const {REFEREE_BUST_COLORS}=await import('../src/core/deluxe-referee-busts.mjs');
 const {encodeGradeFrame}=await import('../src/core/deluxe-grade-scene.mjs');
 const p=fixture(),colorSet=new Set(REFEREE_BUST_COLORS);
 const rgb555=hex=>[1,3,5].reduce((out,pos,i)=>out|(Math.round(parseInt(hex.slice(pos,pos+2),16)*31/255)<<(i*5)),0);
 const portraits=[];
 for(let selected=0;selected<4;selected++){
  writeScreenDesign(p.changes,'rules',{...screenDesign(p.changes,'rules'),layout:'compacto'});
  const d=effectiveDesign(p.changes,'rules'),model=designModel('rules',p,4,'league',{row4:selected});
  const ctx=rasterCanvas(),hits=renderDesign(ctx,'rules',model,d),rgba=ctx.getImageData().data;
  const cards=hits.filter(h=>h.priorityRow===4);assert.equal(cards.length,4);
  assert.deepEqual(model.rows[4][1],['CARLOS','HEINZ','HASEGAWA','ALEATÓRIO']);
  const marks=cards.map(card=>{
   const out=[];
   for(let y=card.top+2;y<card.top+25;y++)for(let x=Math.round(card.left+card.width/2)-11;x<Math.round(card.left+card.width/2)+11;x++){
    const i=(y*256+x)*4,hex='#'+Array.from(rgba.slice(i,i+3),v=>v.toString(16).padStart(2,'0')).join('');
    if(colorSet.has(hex))out.push(hex);else out.push('.');
   }
   return out.join(',');
  });
  assert.equal(new Set(marks.slice(0,3)).size,3);
  assert.ok(marks.slice(0,3).every(mark=>REFEREE_BUST_COLORS.filter(c=>mark.includes(c)).length>=4));
  assert.ok(REFEREE_BUST_COLORS.every(c=>!marks[3].includes(c)));
  if(!selected)portraits.push(...marks.slice(0,3));else assert.deepEqual(marks.slice(0,3),portraits);
  const frame=encodeGradeFrame({rgba,sources:[],design:d,extraColors:REFEREE_BUST_COLORS});
  assert.ok(frame.count<=384);
  const palette=Array.from({length:16},(_,i)=>frame.palette[i*2]|frame.palette[i*2+1]<<8);
  assert.ok(REFEREE_BUST_COLORS.every(c=>palette.includes(rgb555(c))));
 }
});

test('redesigned rules accept complete Portuguese labels with independent native limits',async()=>{
 const {DELUXE_MENU_SECTIONS,validateMenuTextField,menuFieldCapacityLabel,RULES_GRAPHIC_PORTUGUESE}=await import('../src/core/deluxe-menu-text.mjs');
 const fields=DELUXE_MENU_SECTIONS.find(s=>s.id==='rules-native').fields,p=fixture();
 const foul=fields[0];
 assert.throws(()=>validateMenuTextField('rules-native',foul,'FALTAS',p.changes),/layout redesenhado/);
 writeScreenDesign(p.changes,'rules',{...screenDesign(p.changes,'rules'),layout:'compacto'});
 assert.match(menuFieldCapacityLabel('rules-native',foul,p.changes),/24 caracteres/);
 for(const f of fields)assert.doesNotThrow(()=>validateMenuTextField('rules-native',f,RULES_GRAPHIC_PORTUGUESE[f[0]],p.changes));
 assert.equal(validateMenuTextField('rules-native',foul,'FALTAS',p.changes),null);
 assert.throws(()=>validateMenuTextField('rules-native',foul,'X'.repeat(25),p.changes),/24 caracteres/);
 assert.throws(()=>validateMenuTextField('rules-native',fields.at(-1),'UMA OPÇÃO EXTRA',p.changes),/duas opções/);
 assert.doesNotThrow(()=>validateMenuTextField('rules-native',fields.at(-1),'ATIVADO DESATIVADO',p.changes));
 p.changes.menuTexts={'rules-native':{...RULES_GRAPHIC_PORTUGUESE}};
 const m=designModel('rules',p,0);
 assert.deepEqual(m.rows.slice(0,4).map(r=>r[0]),['FALTAS','C. AMARELOS','IMPEDIMENTOS','PRORROGAÇÃO']);
 assert.deepEqual(m.rows[3][1],['GOL DE OURO','ATÉ O FIM']);
 const imported=importDeluxeModule(fixture(),'rules',JSON.parse(JSON.stringify(exportDeluxeModule(p,'rules'))));
 assert.deepEqual(imported.changes.menuTexts,p.changes.menuTexts);
});

test('long graphical rule labels leave native record boundaries intact and Portuguese preset follows layout',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {DELUXE_MENU_SECTIONS,applyDeluxeMenuTexts,encodeNativeMenuField,RULES_GRAPHIC_PORTUGUESE}=await import('../src/core/deluxe-menu-text.mjs');
 const {applyTextPreset}=await import('../src/core/deluxe-text-presets.mjs');
 const base=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),p=fixture(),fields=DELUXE_MENU_SECTIONS.find(s=>s.id==='rules-native').fields;
 writeScreenDesign(p.changes,'rules',{...screenDesign(p.changes,'rules'),layout:'compacto'});
 const next=applyTextPreset(p,base,'rules-native','portuguese'),values=next.changes.menuTexts;
 assert.deepEqual(values['rules-native'],RULES_GRAPHIC_PORTUGUESE);
 assert.deepEqual(next.changes.screenDesigns,p.changes.screenDesigns);
 const out=base.slice();applyDeluxeMenuTexts(out,base,values,next.changes);
 const expected=base.slice();
 for(const f of fields){try{const [bytes]=encodeNativeMenuField(f,values['rules-native'][f[0]]);expected.set(bytes,f[3].pool.segments[0].pc);}catch{/* longer rendered-only labels leave the original record intact */}}
 assert.deepEqual(out,expected);
 const untouched=base.slice();
 assert.throws(()=>applyDeluxeMenuTexts(untouched,base,values,{}),/layout redesenhado/);
 assert.deepEqual(untouched,base);
});

test('scenario exit text is editable, saved in the module and event precedes the remaining time',()=>{
 const p=fixture();
 writeScreenDesign(p.changes,'scenarios',{...screenDesign(p.changes,'scenarios'),layout:'grade',exitLabel:'SAIR'});
 p.changes.scenarios={2:{team1:0,team2:1,score1:1,score2:2,seconds:114,referee:0,description:'Vença a partida!'}};
 const m=designModel('scenarios',p,2);
 assert.equal(m.items[12],'SAIR');assert.equal(m.layers.find(l=>l.id==='item12').text,'SAIR');
 assert.equal(m.layers.find(l=>l.id==='row1').text,'ESCANTEIO restando 1:54');
 const result=importDeluxeModule(fixture(),'scenarios',JSON.parse(JSON.stringify(exportDeluxeModule(p,'scenarios'))));
 assert.equal(result.changes.screenDesigns.scenarios.exitLabel,'SAIR');
 for(const id of ['options','rules']){writeScreenDesign(p.changes,id,{...screenDesign(p.changes,id),layout:'compacto',exitLabel:'VOLTAR'});assert.equal(designModel(id,p).items.at(-1),'VOLTAR');}
 assert.throws(()=>writeScreenDesign(p.changes,'scenarios',{...screenDesign(p.changes,'scenarios'),exitLabel:''}),/EXIT/);
 for(const layout of ['grade','quatro-colunas','jornal']){
  writeScreenDesign(p.changes,'scenarios',{...screenDesign(p.changes,'scenarios'),layout});
  const hits=renderDesign(rasterCanvas(),'scenarios',m,effectiveDesign(p.changes,'scenarios'));
  assert.equal(hits.filter(h=>/^item(?:[0-9]|1[012])$/.test(h.id)).length,13);
  assert.ok(hits.filter(h=>/^item(?:[0-9]|1[01])$/.test(h.id)).every(h=>h.left>=8&&h.left+h.width<=248&&h.top+h.height<=104));
 }
});
