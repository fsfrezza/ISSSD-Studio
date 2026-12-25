import test from 'node:test';
import assert from 'node:assert/strict';
import {DESIGN_SCREENS,DESIGN_PALETTES,screenDesign,effectiveDesign,writeScreenDesign,validateScreenDesigns,resetScreenDesign} from '../src/core/deluxe-screen-designs.mjs';
import {teamSectorRatings,visibleSelectionGroups,navigateSelection,selectionIdentityChoice,renderSelectionDesign,SELECTION_LAYERS} from '../deluxe-editor/selection-designs.mjs';
const groups=[{name:'A',teams:[0,1,2].map(projectSlot=>({projectSlot,plusId:projectSlot,name:'Equipe '+projectSlot}))},{name:'B',teams:[3,4].map(projectSlot=>({projectSlot,plusId:projectSlot,name:'Equipe '+projectSlot}))},{name:'Secreto',teams:[{projectSlot:5,plusId:5,name:'GG'}]}];
test('seleção de grupos e equipes, sem exibir ocultos e secretos não desbloqueados',()=>{
 const changes={structure:{secret:[5]},hiddenGroups:[1]};
 const available=visibleSelectionGroups(groups,changes);
 assert.deepEqual(available.map(g=>g.name),['A']);
 assert.equal(navigateSelection(available,0,'prevTeam'),2);
 assert.equal(navigateSelection(available,2,'nextTeam'),0);
 assert.equal(navigateSelection(available,5,'nextGroup'),0);
 const unlocked=visibleSelectionGroups(groups,changes,true);
 assert.equal(navigateSelection(unlocked,2,'nextGroup'),5);
 assert.equal(navigateSelection(unlocked,5,'prevGroup'),0);
 const regular=visibleSelectionGroups(groups,{});
 assert.equal(navigateSelection(regular,2,'nextGroup'),4);
 assert.equal(navigateSelection(regular,0,'prevGroup'),5);
 assert.equal(navigateSelection([],0,'nextTeam'),null);
});
test('estimativas por posição natural e identidade de equipe respeitam disponibilidade',()=>{
 assert.deepEqual(teamSectorRatings([{naturalPosition:1,skills:{a:10,b:8}},{naturalPosition:3,skills:{a:6}},{naturalPosition:5,skills:{a:8}},{naturalPosition:6,skills:{a:10}}]),{gk:90,df:60,mf:70,fw:90});
 const team=groups[0].teams[0],crest={width:32,height:32};
 const changes={identityAssets:{teams:{0:{crest,useFlag:false}}}};
 assert.equal(selectionIdentityChoice(changes,team,'flag').kind,'crest');
 assert.equal(selectionIdentityChoice(changes,team,'auto').artwork,crest);
 assert.equal(selectionIdentityChoice({identityAssets:{...changes.identityAssets,enabled:false}},team,'crest').kind,'flag');
 assert.equal(selectionIdentityChoice({},team,'crest').kind,'flag');
 assert.deepEqual(teamSectorRatings([]),{gk:null,df:null,mf:null,fw:null});
});
test('design 05 é independente, persistível e não modifica opções nativas',()=>{
 const changes={selectionLayout:{mode:'mixed',secondaryFlag:true,flagAboveCrest:true,nativeArtwork:true},selectionLayoutApplied:{mode:'mixed',secondaryFlag:true,flagAboveCrest:true,nativeArtwork:true}};
 const before=JSON.stringify(changes);
 writeScreenDesign(changes,'01',{...screenDesign(changes,'01'),theme:'arcade',colors:{accent:'#123456'}});
 const design={...screenDesign(changes,'05'),layout:'personalizada',inherit:true,identity:'crest',positions:{identity:{x:62,y:80,size:100,align:'center'},fw:{x:88,y:120,size:12,align:'right'}},colors:{fw:'#abcdef'},image:'data:image/png;base64,AAAA'};
 writeScreenDesign(changes,'05',design);
 const copy=JSON.parse(JSON.stringify(changes));validateScreenDesigns(copy.screenDesigns);
 assert.deepEqual(screenDesign(copy,'05'),design);
 assert.equal(effectiveDesign(copy,'05').palette.fw,'#abcdef');
 assert.equal(effectiveDesign(copy,'05').palette.accent,'#123456');
 assert.throws(()=>writeScreenDesign(copy,'05',{...design,identity:'photo'}));
 assert.throws(()=>writeScreenDesign(copy,'05',{...design,positions:{identity:{x:62,y:80,size:113,align:'center'}}}));
 resetScreenDesign(copy,'05');resetScreenDesign(copy,'01');assert.equal(JSON.stringify(copy),before);
});
test('todas as alternativas renderizam quatro setores e navegação real; personalizada move elementos',()=>{
 const ctx={fillRect(){},strokeRect(){},beginPath(){},arc(){},stroke(){},drawImage(){},fillText(){},measureText(t){return {width:t.length*6}}};
 const group=groups[0],team=group.teams[0],model={group,team,ratings:{gk:90,df:80,mf:70,fw:60},footer:'A: CONFIRMAR B: CANCELAR'};
 const image={width:32,height:24};
 for(const theme of Object.keys(DESIGN_PALETTES))for(const layout of [...DESIGN_SCREENS['05'].layouts,'personalizada']){
  const changes={};writeScreenDesign(changes,'05',{...screenDesign(changes,'05'),layout,theme,positions:{identity:{x:100,y:90,size:64,align:'center'}}});
  const hits=renderSelectionDesign(ctx,model,effectiveDesign(changes,'05'),{image,artwork:image,getArtwork:()=>image});
  for(const k of Object.keys(SELECTION_LAYERS))assert.ok(hits.some(h=>h.key===k),k);
  for(const action of ['prevGroup','nextGroup','prevTeam','nextTeam'])assert.ok(hits.some(h=>h.action===action));
  if(layout==='grade-destaque')assert.deepEqual(hits.filter(h=>typeof h.action==='number').map(h=>h.action),[0,1,2]);
  if(layout==='personalizada')assert.equal(hits.find(h=>h.key==='identity').x,68);
 }
});
test('painel de seleção: troca layout, navega e confirma, salva cores e restaura sem alterar opções nativas',async()=>{
 const {installSelectionDesignEditor}=await import('../deluxe-editor/selection-designs.mjs');
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.checked=false;this.hidden=false;this.value='';this.style={};this.isConnected=true;}
  append(...items){for(const i of items){i.parentElement=this;this.children.push(i);if(this.tag==='select'&&this.children.length===1)this.value=i.value;}}
  setAttribute(k,v){this[k]=v;}
  getContext(){return {fillRect(){},strokeRect(){},beginPath(){},arc(){},stroke(){},drawImage(){},fillText(){},measureText(t){return {width:t.length*6}}};}
 }
 const saved=globalThis.document;globalThis.document={createElement:tag=>new El(tag)};
 try{
  const root=new El('div'),project={changes:{selectionLayout:{mode:'optimized',secondaryFlag:false}}};let selected,nativeMode,gradeApplied,gradeFailure=false;
  installSelectionDesignEditor(root,{getProject:()=>project,groups,teamSlot:0,getFlag:()=>({width:32,height:24}),getPlayers:()=>[],onSelectTeam:s=>{selected=s},onStatus:()=>{},onApplyGrade:async v=>{if(gradeFailure)throw Error('screenOptions: teste');gradeApplied=v;project.changes.selectionLayoutApplied=v;},mountNative:host=>({setChoice:choice=>{nativeMode=choice;project.changes.selectionLayout=choice==='classic'?{mode:'classic',secondaryFlag:false}:{mode:'optimized',secondaryFlag:false};}})});
  const all=el=>[el,...el.children.flatMap(all)],findButton=t=>all(root).find(e=>e.tag==='button'&&e.textContent===t),findField=t=>all(root).find(e=>e.tag==='label'&&e.textContent===t).children[0];
  const layout=findField('Layout');assert.equal(layout.value,'optimized');assert.equal(layout.children.length,8);layout.value='original';layout.onchange();assert.equal(nativeMode,'classic');layout.value='optimized';layout.onchange();assert.equal(nativeMode,'optimized');layout.value='minimal-horizontal';layout.onchange();
  assert.equal(project.changes.screenDesigns['05'].layout,'minimal-horizontal');
  const apply=findButton('Implementar na ROM (experimental)');assert.equal(apply.hidden,true);
  layout.value='grade-destaque';layout.onchange();assert.equal(apply.hidden,false);
  const feedback=all(root).find(e=>e.className==='selection-apply-feedback');assert.match(feedback.textContent,/Ainda não aplicada/);
  gradeFailure=true;let running=apply.onclick();assert.equal(apply.disabled,true);assert.match(feedback.textContent,/Aguarde/);await running;assert.match(feedback.textContent,/screenOptions: teste/);assert.equal(feedback['data-kind'],'error');assert.equal(apply.disabled,false);
  gradeFailure=false;await apply.onclick();assert.equal(gradeApplied.gridLabels,true);assert.equal(gradeApplied.mode,'mixed');assert.equal(feedback['data-kind'],'success');assert.match(feedback.textContent,/implementação experimental preparada no projeto/);assert.equal(apply.textContent,'Reaplicar na ROM');
  layout.value='minimal-horizontal';layout.onchange();assert.equal(apply.hidden,true);
  assert.equal(project.changes.selectionLayoutApplied.gridLabels,true);
  const font=findField('Fonte');assert.equal(font.children.length,3);font.value='Century Gothic';font.onchange();assert.equal(project.changes.screenDesigns['05'].font,'Century Gothic');
  findButton('→ Próxima equipe').onclick();findButton('A · Confirmar equipe').onclick();assert.equal(selected,1);
  findButton('R · Próximo grupo').onclick();findButton('A · Confirmar equipe').onclick();assert.equal(selected,4);
  findButton('B · Cancelar seleção').onclick();findButton('A · Confirmar equipe').onclick();assert.equal(selected,0);
  const color=findField('Fundo');color.value='#000011';color.oninput();assert.equal(project.changes.screenDesigns['05'].colors.background,'#000011');
  layout.value='personalizada';layout.onchange();const x=findField('X');x.value='111';x.onchange();assert.equal(project.changes.screenDesigns['05'].positions.group.x,111);
  findButton('Restaurar design nativo').onclick();assert.equal(project.changes.screenDesigns,undefined);
  assert.deepEqual(project.changes.selectionLayout,{mode:'optimized',secondaryFlag:false});
 }finally{globalThis.document=saved;}
});
test('grade com destaque mostra siglas explícitas ou automáticas sem substituir o nome principal',()=>{
 const group={name:'Grupo',teams:[{projectSlot:0,plusId:0,name:'São Paulo',abbreviation:'SPF'},{projectSlot:1,plusId:1,name:'Corinthians'},{projectSlot:2,plusId:2,name:'Costa Rica'}]};
 const texts=[],ctx={fillRect(){},strokeRect(){},beginPath(){},arc(){},stroke(){},drawImage(){},fillText(t,x,y,w){texts.push({t,y,w});},measureText(t){return {width:t.length*6}}};
 const d=effectiveDesign({screenDesigns:{'05':{...screenDesign({},'05'),layout:'grade-destaque',shadow:false}}},'05');
 renderSelectionDesign(ctx,{team:group.teams[0],group,ratings:{gk:1,df:2,mf:3,fw:4},footer:'A: OK'},d);
 assert.deepEqual(texts.filter(t=>t.y===166).map(t=>t.t),['SPF','COR','COS']);
 assert.ok(texts.some(t=>t.t==='São Paulo'));
});

test('rodapé A/B tem espaçamento fixo em todos os layouts alternativos da seleção',()=>{
 for(const layout of [...DESIGN_SCREENS['05'].layouts,'personalizada']){
  const texts=[],ctx={fillRect(){},strokeRect(){},beginPath(){},arc(){},stroke(){},drawImage(){},fillText(t,x,y,w){texts.push({t,x,y,w});},measureText(t){return {width:t.length*5}}};
  const changes={screenDesigns:{'05':{...screenDesign({},'05'),layout,shadow:false}}},group=groups[0];
  const hits=renderSelectionDesign(ctx,{group,team:group.teams[0],ratings:{gk:90,df:80,mf:70,fw:60},footer:'A: CONFIRMAR  B: CANCELAR'},effectiveDesign(changes,'05'));
  const a=texts.find(t=>t.t==='A: CONFIRMAR'),b=texts.find(t=>t.t==='B: CANCELAR');
  assert.ok(a&&b);assert.equal(a.y,b.y);assert.ok(b.x-a.x-a.w>=28);const footer=hits.find(h=>h.key==='footer');assert.equal(footer.x+footer.w/2,128);
 }
});

test('grade compact statistics stay clear of team row and normal font retains selected family',()=>{
 const texts=[],ctx={fillRect(){},strokeRect(){},beginPath(){},arc(){},stroke(){},drawImage(){},fillText(t,x,y,w){texts.push({t,x,y,w,font:this.font});},measureText(t){return {width:t.length*5}}};
 const group=groups[0],team=group.teams[0];
 for(const size of [70,100,140]){
  const d=effectiveDesign({screenDesigns:{'05':{...screenDesign({},'05'),layout:'grade-destaque',font:'Century Gothic',size,shadow:false}}},'05');
  const hits=renderSelectionDesign(ctx,{team,group,ratings:{gk:50,df:63,mf:67,fw:70},footer:'A: CONFIRMAR  B: CANCELAR'},d,{artwork:{width:24,height:16}});
  const stats=['gk','df','mf','fw'].map(k=>hits.find(h=>h.key===k));
  assert.deepEqual(stats.map(h=>h.y+(h.h-2)/2),[71,85,99,113]);
  assert.ok(stats.at(-1).y+stats.at(-1).h<=123);
  assert.ok(hits.find(h=>h.key==='identity').y+hits.find(h=>h.key==='identity').h<123);
 }
 assert.ok(texts.some(t=>t.t==='Equipe 0'&&t.font.startsWith('normal ')&&t.font.includes('Century Gothic')));
 assert.ok(texts.some(t=>t.t==='A: CONFIRMAR'&&t.font.startsWith('normal ')));
});
