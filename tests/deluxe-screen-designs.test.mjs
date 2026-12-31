import test from 'node:test';
import assert from 'node:assert/strict';
import {DESIGN_SCREENS,DESIGN_PALETTES,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign,validateScreenDesigns,playerCountLimit} from '../src/core/deluxe-screen-designs.mjs';
import {designModel,renderDesign,designColumns,nextDesignSelection} from '../deluxe-editor/screen-designs.mjs';
test('compatibilidade e armazenamento independente de tema, layout e cores',()=>{
 const changes={improvements:[],strategyTexts:{}},before=JSON.stringify(changes);
 assert.equal(screenDesign(changes,'01').layout,'original');assert.equal(JSON.stringify(changes),before);
 writeScreenDesign(changes,'01',{...screenDesign(changes,'01'),layout:'duas-colunas',theme:'arcade',colors:{accent:'#123456'}});
 writeScreenDesign(changes,'02',{...screenDesign(changes,'02'),layout:'tres-colunas',inherit:true,colors:{text:'#abcdef'}});
 const copy=JSON.parse(JSON.stringify(changes));validateScreenDesigns(copy.screenDesigns);
 assert.equal(effectiveDesign(copy,'02').palette.accent,'#123456');assert.equal(effectiveDesign(copy,'02').palette.text,'#abcdef');assert.equal(effectiveDesign(copy,'02').theme,'arcade');
 writeScreenDesign(copy,'02',{...screenDesign(copy,'02'),layout:'lista'});assert.equal(effectiveDesign(copy,'02').palette.text,'#abcdef');
 resetScreenDesign(copy,'01');resetScreenDesign(copy,'02');assert.equal(JSON.stringify(copy),before);
});
test('personalizada preserva imagem, posições e alinhamento e rejeita campos inválidos',()=>{
 const changes={};const d={...screenDesign(changes,'04'),layout:'personalizada',image:'data:image/png;base64,AAAA',positions:{title:{x:131,y:98,size:21,align:'center'}}};
 writeScreenDesign(changes,'04',d);assert.deepEqual(JSON.parse(JSON.stringify(changes)).screenDesigns['04'],d);
 for(const patch of [{layout:'bogus'},{colors:{text:'red'}},{positions:{title:{x:-1,y:0,size:10,align:'left'}}},{image:'https://example.com/a.png'}])assert.throws(()=>writeScreenDesign(changes,'04',{...d,...patch}));
});
test('modelos reutilizam textos reais e mantêm limites e títulos em português',()=>{
 const project={changes:{menuTexts:{'game-type-native':{league:'LIGA CURTA',leagueHelp:'Liga personalizada'}}}};
 assert.equal(designModel('02',project,1).items[1],'LIGA CURTA');assert.equal(designModel('02',project,1).description,'Liga personalizada');
 assert.equal(designModel('01',project).items.length,8);
 assert.equal(designModel('04',project,7,'league').title,'NÚMERO DE JOGADORES');assert.equal(designModel('04',project,7,'league').selected,5);
 assert.equal(playerCountLimit('tournament'),8);assert.equal(designModel('04',project,7,'tournament').items.length,8);
});
test('todos os layouts e temas emitem composição com texto e sem exceções',()=>{
 const ctx={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},drawImage(){},fillText(){},measureText(t){return {width:t.length*6}}};
 for(const [id,s]of Object.entries(DESIGN_SCREENS).filter(([id])=>id!=='05'))for(const theme of Object.keys(DESIGN_PALETTES))for(const layout of ['original','personalizada',...s.layouts]){
  const changes={screenDesigns:{[id]:{...screenDesign({},id),theme,layout}}};validateScreenDesigns(changes.screenDesigns);
  const model=designModel(id,{changes},0,'tournament');model.scoreOriginalImage={};model.scoreCleanImage={};const layers=renderDesign(ctx,id,model,effectiveDesign(changes,id),null);
  if(layout==='original'&&['scoreboard','match-statistics'].includes(id)){assert.equal(layers.length,0);continue;}
  assert.ok(layers.some(l=>l.id===('scoreboard'===id?'clock':id==='match-intro'?'team1':'title')));
 }
});

test('rascunhos de telas removidas continuam válidos, mas não podem ser editados nem exibidos',()=>{
 const legacy={screenDesigns:{'03':{...screenDesign({},'03'),layout:'letreiro'},'11':{...screenDesign({},'11'),layout:'personalizada'}}};
 const before=JSON.stringify(legacy);validateScreenDesigns(legacy.screenDesigns);assert.deepEqual(Object.keys(DESIGN_SCREENS),['training-mode','training-practice','options','rules','scenarios','01','02','04','05','06','07','08','09','match-intro','scoreboard','match-statistics']);
 for(const id of ['03','11']){assert.throws(()=>designModel(id,{changes:legacy}));assert.throws(()=>writeScreenDesign(legacy,id,screenDesign(legacy,id)));}
 assert.equal(JSON.stringify(legacy),before);
});

test('Jogatina tem apenas layouts úteis e lê projetos com opções retiradas',()=>{
 assert.deepEqual(DESIGN_SCREENS['02'].layouts,['lista','lateral','tres-colunas']);
 for(const [old,next] of [['grade','lista'],['abas','tres-colunas']]){
  const changes={screenDesigns:{'02':{...screenDesign({},'02'),layout:old,colors:{accent:'#abcdef'},theme:'arcade'}}};
  validateScreenDesigns(changes.screenDesigns);
  const d=screenDesign(changes,'02');assert.equal(d.layout,next);assert.equal(d.colors.accent,'#abcdef');assert.equal(d.theme,'arcade');
  writeScreenDesign(changes,'02',d);assert.equal(changes.screenDesigns['02'].layout,next);
 }
 assert.ok(DESIGN_SCREENS['04'].layouts.includes('grade'));
});
test('painel lateral mostra a descrição da opção, sem repetir Jogatina; três colunas mantêm os textos nas caixas',()=>{
 const project={changes:{menuTexts:{'game-type-native':{friendly:'AMISTOSO',league:'LIGA CURTA',tournament:'TORNEIO CURTO',friendlyHelp:'X1 MAROTO',leagueHelp:'Até seis jogadores',tournamentHelp:'Até oito jogadores'}}}};
 let text=[];
 const ctx={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},drawImage(){},fillText(t,x,y){text.push({t,x,y})},measureText(t){return {width:t.length*Number.parseInt(this.font.match(/(\d+)px/)[1])*0.6}}};
 for(const layout of ['lista','lateral','tres-colunas'])for(let selected=0;selected<3;selected++){
  text=[];const changes={screenDesigns:{'02':{...screenDesign({},'02'),layout,size:140,shadow:false}}};
  const model=designModel('02',project,selected),hits=renderDesign(ctx,'02',model,effectiveDesign(changes,'02'),null);
  assert.equal(text.filter(t=>t.t==='JOGATINA').length,1);
  assert.equal(hits.filter(t=>t.id.startsWith('item')).length,3);
  const desc=hits.find(t=>t.id==='description');assert.ok(desc);
  if(layout==='lateral'){assert.ok(desc.left>=145);assert.ok(desc.top>=54&&desc.top+desc.height<=190);}
  else assert.ok(desc.top>=158&&desc.top+desc.height<=200);
  const choices=hits.filter(t=>t.id.startsWith('item'));
  for(const item of choices)assert.ok(item.left>=0&&item.left+item.width<=256&&item.top>=38&&item.top+item.height<=200);
 }
});

test('Menu principal e Número de jogadores mantêm só disposições distintas e migram rascunhos antigos',()=>{
 assert.deepEqual(DESIGN_SCREENS['01'].layouts,['duas-colunas','lista']);
 assert.deepEqual(DESIGN_SCREENS['04'].layouts,['grade','lista','faixa']);
 for(const [id,old,next] of [['01','lateral','lista'],['01','cartoes','duas-colunas'],['01','classico','lista'],['01','placar','duas-colunas'],['04','duas-colunas','grade'],['04','painel','grade']]){
  const changes={screenDesigns:{[id]:{...screenDesign({},id),layout:old,theme:'placar',colors:{accent:'#abcdef'}}}};
  validateScreenDesigns(changes.screenDesigns);const d=screenDesign(changes,id);
  assert.equal(d.layout,next);assert.equal(d.theme,'placar');assert.equal(d.colors.accent,'#abcdef');
  writeScreenDesign(changes,id,d);assert.equal(changes.screenDesigns[id].layout,next);
 }
});
test('navegação respeita a geometria das listas, faixas e grades',()=>{
 assert.equal(designColumns('04','grade',6),3);assert.equal(designColumns('04','grade',8),4);
 assert.equal(nextDesignSelection('01','duas-colunas',8,0,'ArrowDown'),2);
 assert.equal(nextDesignSelection('01','duas-colunas',8,0,'ArrowRight'),1);
 assert.equal(nextDesignSelection('04','grade',6,2,'ArrowDown'),5);
 assert.equal(nextDesignSelection('04','grade',8,7,'ArrowUp'),3);
 assert.equal(nextDesignSelection('04','faixa',8,0,'ArrowLeft'),7);
 assert.equal(nextDesignSelection('04','faixa',8,0,'ArrowDown'),0);
 assert.equal(nextDesignSelection('01','lista',8,0,'ArrowUp'),7);
 assert.equal(nextDesignSelection('02','tres-colunas',3,0,'ArrowRight'),1);
});

test('Menu principal e Jogatina compartilham a mesma tela de prévia, seletor e controle de seleção nativo',async()=>{
 const {installScreenDesigns}=await import('../deluxe-editor/screen-designs.mjs');
 const {isExperimentalScreenLayout}=await import('../src/core/deluxe-screen-designs.mjs');
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.value='';this.style={};}
  get ownerDocument(){return globalThis.document;}
  removeAttribute(k){delete this[k];}
  append(...items){for(const i of items){i.parentElement=this;this.children.push(i);if(this.tag==='select'&&this.children.length===1)this.value=i.value;}}
  replaceChildren(...items){this.children=[];this.value='';this.append(...items);}
  querySelectorAll(){return this.children.flatMap(e=>[e,...e.querySelectorAll()]).filter(e=>['input','select','button'].includes(e.tag));}
  get options(){return this.children;}
  setAttribute(k,v){this[k]=v;}
  getContext(){return {fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},drawImage(){},clearRect(){},fillText:()=>{this.draws=(this.draws??0)+1;},measureText:t=>({width:t.length*6})};}
 }
 const ids={};for(const [id,tag] of [['design01','div'],['design02','div'],['menuPreview','canvas'],['menuSelection','select'],['menuScale','input'],['screenOpenGamePreview','canvas'],['screenOpenGameSelection','select']]){ids[id]=new Element(tag);new Element('div').append(ids[id]);}
 const previous=globalThis.document;globalThis.document={createElement:tag=>new Element(tag),getElementById:id=>ids[id]};
 const p={changes:{mainMenu:{texts:{openGame:'JOGATINA'}},menuTexts:{'game-type-native':{friendly:'AMISTOSO'}}}},calls=[];
 try{
  const editor=installScreenDesigns({getProject:()=>p,getFile:()=>null,onStatus:()=>{},drawNative:(id,mode)=>{calls.push([id,mode]);return true;}});
  const all=el=>[el,...el.children.flatMap(all)];
  for(const [id,prefix] of [['01','menu'],['02','screenOpenGame']]){
   const host=ids['design'+id],layout=all(host).find(e=>e.tag==='label'&&e.textContent==='Layout').children[0];
   assert.deepEqual(layout.children.slice(0,2).map(o=>o.value),['original','optimized']);
   assert.equal(layout.value,'optimized');assert.ok(!all(host).some(e=>e.tag==='canvas'));
   layout.value='original';layout.onchange();assert.deepEqual(calls.filter(c=>c[0]===id).at(-1),[id,'original']);
   layout.value='lista';layout.onchange();assert.deepEqual(calls.filter(c=>c[0]===id).at(-1),[id,'experimental']);assert.ok(ids[prefix+'Preview'].draws>0);
   layout.value='optimized';layout.onchange();assert.deepEqual(calls.filter(c=>c[0]===id).at(-1),[id,'optimized']);
   assert.equal(p.changes.screenDesigns[id].layout,'optimized');assert.equal(isExperimentalScreenLayout(id,'optimized'),false);
   assert.equal(isExperimentalScreenLayout(id,'lista'),true);
  }
 }finally{globalThis.document=previous;}
});

test('rodapé A/B tem dois rótulos separados por pelo menos 28 pixels em todas as prévias de menus',()=>{
 const measure=t=>t.length*5;
 for(const id of ['01','02','04'])for(const layout of ['personalizada',...DESIGN_SCREENS[id].layouts]){
  const texts=[],ctx={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},drawImage(){},fillText(t,x,y,w){texts.push({t,x,y,w});},measureText(t){return {width:measure(t)}}};
  const changes={screenDesigns:{[id]:{...screenDesign({},id),layout,shadow:false}}};
  const model=designModel(id,{changes}),hits=renderDesign(ctx,id,model,effectiveDesign(changes,id));
  const a=texts.find(t=>t.t==='A: CONFIRMA'),b=texts.find(t=>t.t==='B: CANCELA');
  assert.ok(a&&b);assert.equal(a.y,b.y);assert.ok(b.x-a.x-a.w>=28);const footer=hits.find(h=>h.id==='footer');assert.equal(footer.left+footer.width/2,128);
 }
});
