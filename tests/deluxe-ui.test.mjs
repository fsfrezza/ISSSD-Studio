import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDeluxeProject,splitRom} from '../src/core/deluxe-project.mjs';
import {readStadiums} from '../src/core/deluxe-native-fields.mjs';
const fixture=process.env.ISSSD_DELUXE_ROM;
test('UI handlers: abrir, editar, salvar projeto, reabrir, exportar e restaurar',{skip:!fixture},async()=>{
 class Element{
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.value='';this.files=[];this.listeners={};this.style={};this.classList={toggle(){},add(){},remove(){},contains:()=>false};this.ownerDocument=globalThis.document;}
  getBoundingClientRect(){return{left:0,top:0,width:this.width,height:this.height};}
  getContext(){return {save(){},restore(){},rect(){},clip(){},translate(){},scale(){},rotate(){},measureText(t){return {width:t.length*6};},beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){},arc(){},fill(){},fillText(){},fillRect(){},drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)};},clearRect(){},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData:()=>{this.drawCount=(this.drawCount??0)+1;}};}
  append(...children){for(const c of children){if(c&&typeof c==='object'){c.parentElement=this;c.ownerDocument=globalThis.document;}this.children.push(c);}}
  prepend(...children){for(const c of children)if(c&&typeof c==='object')c.parentElement=this;this.children.unshift(...children);}
  querySelectorAll(){return [];}
  querySelector(){return null;}
  closest(selector){if(selector==='label'||selector==='details'||selector==='.card')return this.parentElement??new Element(selector);return null;}
  after(){}
  insertBefore(child,before){const at=this.children.indexOf(before);this.children.splice(at<0?this.children.length:at,0,child);}
  remove(){}
  contains(){return false;}
  get firstChild(){return this.children[0];}
  get options(){return this.children;}
  get selectedOptions(){return this.children.filter(c=>c.value===this.value);}
  get childNodes(){return this.children;}
  get firstElementChild(){return this.children[0];}
  get lastElementChild(){return this.children.at(-1);}
  focus(){}
  reportValidity(){return !this.validationMessage;}
  replaceChildren(...children){this.children=[];this.append(...children);}
  setAttribute(key,value){this[key]=value;}
  removeAttribute(key){delete this[key];}
  setCustomValidity(value){this.validationMessage=value;}
  addEventListener(name,fn){this.listeners[name]=fn;}
  click(){this.clicked=true;if(this.tag==='a')downloads.push({name:this.download,blob:blobs.get(this.href)});}
 }
 const composerIds=[...fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8').matchAll(/id="(titleComposer[^"]+)"/g)].map(m=>m[1]);
 const screenIds=[...fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8').matchAll(/id="((?:screen|stadiumLayout|announcementLayout)[^"]+)"/g)].map(m=>m[1]);
 const openingIds=[...fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8').matchAll(/id="(opening[^"]+)"/g)].map(m=>m[1]);
 const tacticsIds=[...fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8').matchAll(/id="((?:tactics|scenario)[^"]+)"/g)].map(m=>m[1]);
 const htmlIds=[...fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 const ids=Object.fromEntries([...htmlIds,...composerIds,...screenIds,...openingIds,...tacticsIds,'projectRomRequest','pendingProjectName','selectProjectRom','openProjectButton','applyPlusGroups','newGroupPanel','newGroupTeams','confirmNewGroup','cancelNewGroup','newGroupStatus','rom','status','projectDownloadLink','fileActionFeedback','texts','stadiums','stadiumData','nativeTexts','cursorHelp','title','resetTitle','save','load','export','improvements','menuTexts','mainMenu','menuScale','menuSelection','resetMenu','menuPreview','menuStatus','soundSelection','soundRate','soundFile','playOriginal','playSound','stopSound','downloadSound','resetSound','soundInfo','soundStatus','downloadWav','resetAllSounds','playGalvao','useGalvao','allGalvao','trainingHud','matchAnnouncements','matchAnnouncementsStatus','matchStatistics','playFb96','useFb96','allFb96','titleTexts','titlePalettes','titleLogoPreview','titleLogoInfo','titleLogoFile','exportTitleLogo','resetTitleLogo','titleLogoStatus','titleComposite','titleLayerPreview','titleLayer','titleLayerFile','exportTitleLayer','resetTitleLayer','titleLayerX','titleLayerY','titleLayerScale','applyTitleTransform','titleLayerInfo','titleLayerStatus','playerTeam','playerSelection','playerFields','playerAppearance','playerStatus','resetPlayer','resetPlayerTeam','resetGroups','groupCards','groupStatus','teamCards','addStructureGroup','resetStructure','playerCount','teamSelection','allTextsActions','textsActions','nativeTextsActions','menuTextsActions','trainingHudActions','matchAnnouncementsActions','matchStatisticsActions','cursorHelpActions','mainMenuActions','titleTextsActions'].map(id=>[id,new Element(id==='projectDownloadLink'?'a':id)]));
 const downloads=[],blobs=new Map();let serial=0;
 const previous={Image:globalThis.Image,bitmap:globalThis.createImageBitmap,fetch:globalThis.fetch,window:globalThis.window,document:globalThis.document,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const pageEvents={};
 const readiness=[];globalThis.document={querySelectorAll:()=>[],querySelector:()=>null,dispatchEvent:event=>{if(event.type==='deluxe:editor-ready')readiness.push(event.detail);},addEventListener:(name,fn)=>pageEvents[name]=fn,getElementById:id=>ids[id],createElement:tag=>new Element(tag),createTextNode:text=>({nodeValue:text,children:[]})};
 for(const e of Object.values(ids)){e.ownerDocument=globalThis.document;e.parentElement=new Element('label');}
 globalThis.Image=class { constructor(){this.complete=false;} };
 URL.createObjectURL=blob=>{const id='blob:test'+serial++;blobs.set(id,blob);return id;};URL.revokeObjectURL=()=>{};
 try{
  await import('../deluxe-editor/app.mjs?ui-test');
  const file=new Uint8Array(fs.readFileSync(fixture));
  assert.ok(ids.improvements.children.length>1);
  assert.ok(ids.improvements.children.slice(1).every(card=>card.tag==='details'&&card.open));
  assert.equal(ids.openProjectButton.disabled,undefined); // Bootstrap HTML sets disabled until the ROM opens.
  ids.load.files=[{text:async()=>'{invalid'}];await ids.load.onchange();assert.match(ids.status.textContent,/Abra primeiro a ROM/);
  const initial=await createDeluxeProject(file);initial.changes.internalTitle='PROJECT FIRST';
  ids.load.files=[{name:'Projeto de teste.issdproj',text:async()=>JSON.stringify(initial)}];await ids.load.onchange();assert.match(ids.status.textContent,/Abra primeiro a ROM/);
  assert.equal(ids.projectRomRequest.hidden,undefined);
  ids.rom.files=[{arrayBuffer:async()=>new ArrayBuffer(16)}];await ids.rom.onchange();assert.equal(ids.openProjectButton.disabled,undefined);
  ids.rom.files=[{arrayBuffer:async()=>file.buffer}];await ids.rom.onchange();assert.equal(ids.openProjectButton.disabled,false);
  assert.match(ids.status.textContent,/ROM Deluxe original reconhecida/);
  ids.load.files=[{name:'Projeto de teste.issdproj',text:async()=>JSON.stringify(initial)}];await ids.load.onchange();assert.equal(ids.title.value,'PROJECT FIRST');assert.match(ids.status.textContent,/Projeto Deluxe reaberto/);
  assert.deepEqual(readiness,[true,true]);
  // Verify observable outcomes instead of the number/order of decorative cards.
  // Detailed editor-specific operations are exercised in their dedicated tests.
  const save=async()=>{await ids.save.onclick();const f=downloads.at(-1);assert.equal(f.name,'Deluxe.issdproj');return JSON.parse(await f.blob.text());};
  assert.equal(ids.export.disabled,false);
  assert.equal(ids.playerTeam.children.length,36);
  assert.equal(ids.teamSelection.children.length,36);
  ids.title.value='EDITED TITLE';ids.title.oninput();
  const edited=await save();assert.equal(edited.changes.internalTitle,'EDITED TITLE');
  await ids.export.onclick();assert.match(ids.status.textContent,/ROM gerada/);assert.equal(downloads.at(-1).name,'Deluxe-editado.sfc');
  assert.equal(downloads.at(-1).blob.size,file.length);
  const actual=new Uint8Array(await downloads.at(-1).blob.arrayBuffer());
  assert.equal(new TextDecoder().decode(actual.slice(0x7fc0,0x7fc0+12)),'EDITED TITLE');
  ids.load.files=[{text:async()=>JSON.stringify(edited)}];await ids.load.onchange();assert.match(ids.status.textContent,/Projeto Deluxe reaberto/);assert.equal(ids.title.value,'EDITED TITLE');
  ids.resetTitle.onclick();assert.equal((await save()).changes.internalTitle,undefined);
  // Native password and ending controls write the same project text fields
  // as the general workspace. No hidden draft is lost on save/reopen.
  const find=(root,pred)=>{if(pred(root))return root;for(const c of root.children??[]){if(c&&typeof c==='object'){const found=find(c,pred);if(found)return found;}}};
  const field=(root,label)=>{const row=find(root,e=>e.tag==='label'&&String(e.textContent).includes(label));assert.ok(row,label);return row.children.find(e=>e.tag==='input'||e.tag==='select');};
  const pass=field(ids.competitionPasswordFields,'Título da tela de emissão da senha');pass.value='SENHA';pass.onchange();
  const defeat=field(ids.competitionDefeatFields,"DON'T GIVE UP");defeat.value='FIM DE JOGO';defeat.oninput();
  const victory=field(ids.competitionVictoryFields,'Pausa final da animação');victory.value='short';victory.onchange();
  const native=await save();
  assert.equal(native.changes.competitionVisuals.password.passwordTitle,'SENHA');
  assert.equal(native.changes.menuTexts['results-native'].data_87d73a,'FIM DE JOGO');
  assert.equal(native.changes.competitionVisuals.victory.hold,'short');
  ids.load.files=[{text:async()=>JSON.stringify(native)}];await ids.load.onchange();assert.match(ids.status.textContent,/Projeto Deluxe reaberto/);
  assert.equal(field(ids.competitionPasswordFields,'Título da tela de emissão da senha').value,'SENHA');
  assert.equal(field(ids.competitionVictoryFields,'Pausa final da animação').value,'short');
  assert.ok(!ids.projectDownloadLink.hidden||ids.projectDownloadLink.href===undefined);
  // A malformed project must not overwrite the currently loaded project.
  ids.load.files=[{text:async()=>'{invalid'}];await ids.load.onchange();assert.equal((await save()).changes.competitionVisuals.password.passwordTitle,'SENHA');
 }finally{globalThis.Image=previous.Image;globalThis.createImageBitmap=previous.bitmap;globalThis.fetch=previous.fetch;globalThis.window=previous.window;globalThis.document=previous.document;URL.createObjectURL=previous.create;URL.revokeObjectURL=previous.revoke;}
});
