import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DELUXE_MODULES,exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {createDeluxeProject,buildDeluxeProject,DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
const fresh=()=>({schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[]}});
test('each editor panel has its own unique partial file format',()=>{
 const html=fs.readFileSync(new URL('../deluxe-editor/index.html',import.meta.url),'utf8');
 const panels=[...html.matchAll(/data-panel="([^"]+)"/g)].map(m=>m[1]).sort();
 assert.deepEqual(Object.keys(DELUXE_MODULES).sort(),panels);assert.equal(new Set(Object.values(DELUXE_MODULES).map(m=>m.extension)).size,panels.length);
 for(const scope of panels){const p=fresh(),file=JSON.parse(JSON.stringify(exportDeluxeModule(p,scope)));assert.deepEqual(importDeluxeModule(p,scope,file),p);}
});
test('player snapshot replaces only player overrides, keeping all untouched categories and original source intact',()=>{
 const source=fresh(),target=fresh();source.changes.players={'0:0':{name:'NEW'}};
 Object.assign(target.changes,{players:{'1:1':{name:'OLD'}},mainMenu:{scale:95,texts:{openGame:'JOGATINA'}},teamAbbreviations:{0:'ABC'},tactics:{test:1},improvements:['backpass'],screenDesigns:{'01':{layout:'lista'}}});
 const before=structuredClone(target),payload=exportDeluxeModule(source,'players'),next=importDeluxeModule(target,'players',JSON.parse(JSON.stringify(payload)));
 assert.deepEqual(next,{...before,changes:{...before.changes,players:source.changes.players}});assert.deepEqual(target,before);
 next.changes.players['0:0'].name='changed';assert.equal(payload.data.players['0:0'].name,'NEW');
 assert.equal(importDeluxeModule(target,'players',exportDeluxeModule(fresh(),'players')).changes.players,undefined);
});
test('stadium and announcement share a native section without replacing the other screen',()=>{
 const source=fresh(),target=fresh();source.changes.menuTexts={'stadium-native':{data_87ca36:'NEW',data_87ca57:'OTHER'}};
 target.changes.menuTexts={'stadium-native':{data_87ca36:'OLD',data_87ca57:'KEEP'},'game-type-native':{friendly:'KEEP'}};
 target.changes.improvements=['backpass','announcement-layout'];source.changes.improvements=['stadium-layout'];
 const next=importDeluxeModule(target,'stadium-screen',exportDeluxeModule(source,'stadium-screen'));
 assert.deepEqual(next.changes.menuTexts,{'stadium-native':{data_87ca36:'NEW',data_87ca57:'KEEP'},'game-type-native':{friendly:'KEEP'}});
 assert.deepEqual(next.changes.improvements,['backpass','announcement-layout','stadium-layout']);
});
test('text import does not change palettes, title composition or menu scale',()=>{
 const source=fresh(),target=fresh();source.changes.mainMenu={texts:{openGame:'NOVO'},scale:80};source.changes.titleScreen={texts:{license:'NOVO'},palettes:{stripe:[0]}};
 target.changes.mainMenu={texts:{openGame:'OLD'},scale:95};target.changes.titleScreen={texts:{license:'OLD'},palettes:{stripe:[7]}};target.changes.titleComposer={prepared:true};
 const next=importDeluxeModule(target,'texts',exportDeluxeModule(source,'texts'));
 assert.deepEqual(next.changes.mainMenu,{texts:{openGame:'NOVO'},scale:95});assert.deepEqual(next.changes.titleScreen,{texts:{license:'NOVO'},palettes:{stripe:[7]}});assert.deepEqual(next.changes.titleComposer,target.changes.titleComposer);
});
test('rejects cross-category, incorrect ROM, unsafe extra paths and differing roster context',()=>{
 const target=fresh(),payload=exportDeluxeModule(target,'players');
 assert.throws(()=>importDeluxeModule(target,'teams',payload),/incompatível/);
 assert.throws(()=>importDeluxeModule(target,'players',{...payload,baseSha256:'wrong'}),/ROM-base/);
 assert.throws(()=>importDeluxeModule(target,'players',{...payload,data:{internalTitle:'wrong'}}),/fora da categoria/);
 assert.throws(()=>importDeluxeModule(target,'players',{...payload,roster:{...payload.roster,slots:[]}}),/Estrutura de equipes/);
 assert.throws(()=>importDeluxeModule(target,'players',JSON.parse(JSON.stringify(payload).replace('"data":{}','"data":{"__proto__":{}}'))),/Chave inválida/);
});
test('real ROM validates imported all-player category and preserves other edits',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const rom=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),source=await createDeluxeProject(rom),destination=structuredClone(source);
 source.changes.players={'0:1':{name:'TESTE'}};destination.changes.internalTitle='CUSTOM DELUXE';
 const next=importDeluxeModule(destination,'players',exportDeluxeModule(source,'players'));assert.equal(next.changes.internalTitle,'CUSTOM DELUXE');
 const output=await buildDeluxeProject(rom,next);assert.ok(output.diff.changedBytes>0);assert.equal(destination.changes.players,undefined);
});
test('real user project roundtrips each module without changing other categories',{skip:!process.env.ISSSD_DELUXE_MODULE_PROJECT},()=>{
 const source=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_MODULE_PROJECT,'utf8'));
 for(const scope of Object.keys(DELUXE_MODULES)){
  const payload=JSON.parse(JSON.stringify(exportDeluxeModule(source,scope))),next=importDeluxeModule(source,scope,payload);
  // Improvement flags may move to the end of the array; their settings remain the same.
  next.changes.improvements.sort();const expected=structuredClone(source);expected.changes.improvements.sort();assert.deepEqual(next,expected,scope);
 }
});

test('partial file controls support manual download and never commit invalid or stale imports',async()=>{
 const {installModuleTransfer}=await import('../deluxe-editor/module-transfer.mjs');
 const node=(tag)=>({tag,children:[],append(...nodes){this.children.push(...nodes);},prepend(...nodes){this.children.unshift(...nodes);},setAttribute(){},click(){this.clicked=true;}});
 const panel=node('section');panel.dataset={panel:'players'};
 const document={querySelectorAll:()=>[panel],createElement:node,addEventListener(){}};
 let project=fresh(),rom=new Uint8Array(4),failure=false,stale=false,commits=0,blob;const messages=[];
 installModuleTransfer({document,getProject:()=>project,getFile:()=>rom,validate:async()=>{if(failure)throw Error('malformed');if(stale)project.changes.internalTitle='changed';},commit:next=>{project=next;commits++;},onStatus:m=>messages.push(m),urlApi:{createObjectURL(b){blob=b;return 'blob:partial';},revokeObjectURL(){}}});
 const [,actions]=panel.children[0].children,[importButton,exportButton,link,input]=actions.children;
 exportButton.onclick();assert.equal(link.hidden,false);assert.equal(link.download,'Deluxe-players.issdplayers');assert.equal(JSON.parse(await blob.text()).scope,'players');
 const source=fresh();source.changes.players={'0:0':{name:'NEW'}};
 input.files=[{size:100,text:async()=>JSON.stringify(exportDeluxeModule(source,'players'))}];
 failure=true;await input.onchange();assert.equal(commits,0);assert.match(messages.at(-1),/malformed/);
 failure=false;stale=true;await input.onchange();assert.equal(commits,0);assert.match(messages.at(-1),/mudou/);
 stale=false;await input.onchange();assert.equal(commits,1);assert.equal(project.changes.internalTitle,'changed');assert.deepEqual(project.changes.players,source.changes.players);assert.equal(importButton.disabled,false);
});
