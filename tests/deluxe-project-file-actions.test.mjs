import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {installProjectFileActions} from '../deluxe-editor/project-file-actions.mjs';
function setup({build=async()=>{throw Error('Campo nativo inválido');},project=JSON.parse(fs.readFileSync(new URL('../Deluxe.issdproj',import.meta.url),'utf8')),blocked=false}={}){
 const saveButton={},exportButton={},feedback={dataset:{}},downloadLink={hidden:true,removeAttribute(k){delete this[k];},click(){if(blocked)throw Error('Download automático bloqueado');}};
 const blobs=new Map();let sequence=0;
 const urlApi={createObjectURL(blob){const k='blob:'+ ++sequence;blobs.set(k,blob);return k;},revokeObjectURL(k){blobs.delete(k);}};
 let messages=[];const actions=installProjectFileActions({saveButton,exportButton,feedback,downloadLink,getProject:()=>project,getFile:()=>new Uint8Array(),build,prepareProject(){},onStatus:m=>messages.push(m),urlApi});
 // file object must remain stable during build.
 return {saveButton,exportButton,feedback,downloadLink,blobs,messages,actions,project};
}
test('Salvar Projeto preserva inclusive rascunhos inválidos para ROM e não chama o gerador',async()=>{
 let builds=0;const env=setup({build:async()=>{builds++;throw Error('Campo nativo inválido');},blocked:true});
 env.project.changes.menuTexts??={};env.project.changes.menuTexts.invalid={foo:'rascunho'};
 env.actions.ready();env.saveButton.onclick();
 assert.equal(builds,0);assert.equal(env.downloadLink.hidden,false);assert.equal(env.downloadLink.download,'Deluxe.issdproj');
 const data=JSON.parse(await env.blobs.get(env.downloadLink.href).text());assert.equal(data.changes.menuTexts.invalid.foo,'rascunho');assert.equal(env.feedback.dataset.kind,'success');
});
test('falha de geração fica visível, não gera ROM parcial e permite salvar o projeto',async()=>{
 const env=setup();env.actions.ready();await env.exportButton.onclick();assert.equal(env.feedback.dataset.kind,'error');assert.match(env.feedback.textContent,/Campo nativo inválido/);assert.equal(env.downloadLink.hidden,true);assert.equal(env.exportButton.disabled,false);
 env.saveButton.onclick();assert.equal(env.downloadLink.hidden,false);
});
test('geração bem-sucedida oferece link manual e mantém bytes do resultado',async()=>{
 const saveButton={},exportButton={},feedback={dataset:{}},downloadLink={hidden:true,removeAttribute(k){delete this[k];},click(){throw Error('bloqueado');}};
 const project={schema:'isssd-deluxe-project-v1',version:1,base:{sha256:'abc',headerSize:0},changes:{}},file=new Uint8Array([1,2,3]);let blob;
 const actions=installProjectFileActions({saveButton,exportButton,feedback,downloadLink,getProject:()=>project,getFile:()=>file,build:async(f,p)=>{assert.equal(f,file);assert.notEqual(p,project);return {rom:new Uint8Array([4,5,6])};},describeResult:()=>'ROM gerada',urlApi:{createObjectURL(b){blob=b;return 'blob:rom'},revokeObjectURL(){}}});
 actions.ready();await exportButton.onclick();
 assert.equal(downloadLink.hidden,false);assert.equal(downloadLink.download,'Deluxe-editado.sfc');assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())],[4,5,6]);assert.equal(feedback.dataset.kind,'success');
});

test('ROM real: os rascunhos de design não modificam a geração nativa',{skip:!process.env.ISSSD_DELUXE_ROM},async()=>{
 const {createDeluxeProject,buildDeluxeProject}=await import('../src/core/deluxe-project.mjs');
 const {screenDesign,writeScreenDesign}=await import('../src/core/deluxe-screen-designs.mjs');
 const file=new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM)),project=await createDeluxeProject(file);
 const baseline=await buildDeluxeProject(file,project);
 // 01, 02 and 04 now have native implementations; use an unapplied selection draft.
 for(const [id,layout] of [['05','minimal-horizontal']])writeScreenDesign(project.changes,id,{...screenDesign(project.changes,id),layout,theme:'arcade'});
 const result=await buildDeluxeProject(file,project);
 assert.deepEqual(result.rom,baseline.rom);
});
