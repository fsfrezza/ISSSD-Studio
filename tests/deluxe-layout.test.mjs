import test from 'node:test';
import assert from 'node:assert/strict';
test('abas preservam painéis e expandir/recolher afeta somente a aba ativa',async()=>{
 class Element{
  constructor(id){this.dataset={};this.id=id;this.attrs={};this.handlers={};this.hidden=false;this.children=[];}
  setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,f){this.handlers[k]=f;}querySelectorAll(){return this.children;}
 }
 const ids=['overview','menu','texts','cursor','stadiums','improvements','title-screen','open-game','handicap','pre-match','stadium-screen','player-count','team-selection'];
 const panels=ids.map(id=>{const e=new Element(id);e.dataset.panel=id;e.children=[{open:false},{open:false}];return e;});
 const buttons=ids.map(id=>{const e=new Element(id);e.dataset.page=id;return e;});
 const controls=Object.fromEntries(['pageTitle','pageDescription','expandAll','collapseAll'].map(id=>[id,new Element(id)]));
 const previous=globalThis.document;
 const events={},dispatched=[];globalThis.document={dispatchEvent:event=>dispatched.push(event.type),querySelectorAll:s=>s==='[data-panel]'?panels:buttons,getElementById:id=>controls[id],addEventListener:(name,handler)=>events[name]=handler};
 try{
  await import('../deluxe-editor/layout.mjs?test');
  assert.equal(panels[0].hidden,false);assert.equal(panels[1].hidden,true);
  assert.equal(buttons[0].hidden,false);assert.ok(buttons.slice(1).every(b=>b.hidden));buttons[2].handlers.click();assert.equal(panels[2].hidden,true);
  events['deluxe:editor-ready']({detail:true});assert.ok(buttons.every(b=>!b.hidden));
  buttons[2].handlers.click();assert.equal(panels[2].hidden,false);assert.equal(panels[0].hidden,true);assert.equal(buttons[2].attrs['aria-current'],'page');
  controls.expandAll.handlers.click();assert.ok(panels[2].children.every(e=>e.open));assert.ok(panels[0].children.every(e=>!e.open));
  buttons[1].handlers.click();buttons[2].handlers.click();assert.ok(panels[2].children.every(e=>e.open));
  controls.collapseAll.handlers.click();assert.ok(panels[2].children.every(e=>!e.open));
  buttons[6].handlers.click();assert.equal(panels[6].hidden,false);assert.equal(controls.pageTitle.textContent,'Tela de título');assert.ok(panels.filter(p=>p!==panels[6]).every(p=>p.hidden));
  buttons[5].handlers.click();assert.equal(controls.expandAll.disabled,false);controls.expandAll.handlers.click();assert.ok(panels[5].children.every(e=>e.open));
  for(const [index,title]of [[7,'Jogatina'],[8,'Handicap'],[9,'Menu pré-partida'],[10,'Seleção de estádio'],[11,'Número de jogadores'],[12,'Seleção de equipes']]){buttons[index].handlers.click();assert.equal(panels[index].hidden,false);assert.equal(controls.pageTitle.textContent,title);assert.ok(panels.filter(p=>p!==panels[index]).every(p=>p.hidden));}
  assert.ok(dispatched.includes('deluxe:team-selection-open'));
  events['deluxe:editor-ready']({detail:false});assert.equal(panels[0].hidden,false);assert.ok(buttons.slice(1).every(b=>b.hidden));
 }finally{globalThis.document=previous;}
});

test('title navigation points to its own populated HTML panel',async()=>{const fs=await import('node:fs/promises');const html=await fs.readFile(new URL('../deluxe-editor/index.html',import.meta.url),'utf8');assert.match(html,/data-page="title-screen"/);const panel=html.match(/<section id="titleScreenPanel" data-panel="title-screen"[^>]*>([\s\S]*?)<\/section>/)?.[1];assert.ok(panel);for(const id of ['titleComposerElements','titleComposerCanvas','titleTexts','titlePalettes'])assert.ok(panel.includes('id="'+id+'"'),id);});

test('não existem painéis nem botões de abertura fictícios',async()=>{const fs=await import('node:fs/promises');const html=await fs.readFile(new URL('../deluxe-editor/index.html',import.meta.url),'utf8');assert.doesNotMatch(html,/data-(?:page|panel)="(?:league-intro|tournament-intro)"|id="design(?:03|11)"/);assert.match(html,/data-panel="open-game"/);assert.match(html,/data-panel="player-count"/);});

test('Seleção de equipes é uma aba própria entre Número de jogadores e Handicap, sem duplicação em Equipes',async()=>{
 const fs=await import('node:fs/promises'),html=await fs.readFile(new URL('../deluxe-editor/index.html',import.meta.url),'utf8'),app=await fs.readFile(new URL('../deluxe-editor/app.mjs',import.meta.url),'utf8');
 const pages=[...html.matchAll(/data-page="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(pages.slice(pages.indexOf('player-count'),pages.indexOf('player-count')+3),['player-count','team-selection','handicap']);
 const section=id=>html.match(new RegExp('<section[^>]+data-panel="'+id+'"[^>]*>([\\s\\S]*?)</section>'))?.[1];
 assert.ok(section('team-selection').includes('id="screenSelectionLayouts"'));
 assert.ok(section('team-selection').includes('id="screenSelectionTeam"'));
 assert.ok(!section('teams').includes('screenSelection'));
 const teamEditor=app.slice(app.indexOf('function renderTeamVisualEditors'),app.indexOf('function renderSelectionScreen'));
 assert.doesNotMatch(teamEditor,/renderSelectionLayoutEditor|installSelectionDesignEditor|previewHost/);
 const selectionEditor=app.slice(app.indexOf('function renderSelectionScreen'),app.indexOf("$('screenSelectionTeam').onchange"));
 assert.match(selectionEditor,/mountNative:nativeHost=>renderSelectionLayoutEditor\(nativeHost/);
 assert.match(selectionEditor,/installSelectionDesignEditor\(previewHost/);
 assert.doesNotMatch(selectionEditor,/\$\('teamSelection'\)\.value/);
});
