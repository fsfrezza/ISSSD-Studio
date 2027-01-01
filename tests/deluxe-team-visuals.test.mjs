import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {validateTeamVisuals,extractGGTeamVisuals,renderDeluxeTeamLabel} from '../src/core/deluxe-team-visuals.mjs';
import {buildDeluxeProject,splitRom} from '../src/core/deluxe-project.mjs';
import {DELUXE_PROJECT_TO_PLUS} from '../src/core/deluxe-team-identity.mjs';
const {ISSSD_DELUXE_ROM:basePath,ISSSD_GG_ROM:referencePath,ISSSD_PLUS_ROM:plusPath,ISSSD_GG_RECOVERED_PROJECT:projectPath}=process.env;
const available=[basePath,referencePath,plusPath,projectPath].every(Boolean);
const word=(b,p)=>b[p]|b[p+1]<<8;
test('compact labels use the native white foreground and fit long team names',()=>{
 for(const name of ['VAPOROSOS','ENCEFALICOS','REPUBLICA TCHECA','IRLANDA DO NORTE']){const raw=renderDeluxeTeamLabel(name);assert.equal(raw.length,64);assert.ok(raw.some((v,i)=>i%2===1&&v));assert.ok(raw.some((v,i)=>i%2===0&&(v&~raw[i+1])));}
 assert.notDeepEqual(renderDeluxeTeamLabel('BRASIL'),renderDeluxeTeamLabel('ITALIA'));
});
test('visual catalog rejects malformed records',()=>{
 assert.equal(validateTeamVisuals(undefined),null);
 assert.throws(()=>validateTeamVisuals({}),/inválido/);
});
test('all sixty visual records survive project roundtrip and export without changing player edits',{skip:!available},async()=>{
 const base=new Uint8Array(fs.readFileSync(basePath)),reference=new Uint8Array(fs.readFileSync(referencePath)),plus=new Uint8Array(fs.readFileSync(plusPath)),project=JSON.parse(fs.readFileSync(projectPath));
 delete project.changes.teamVisuals;
 const before=structuredClone(project),catalog=extractGGTeamVisuals(reference,plus,crypto.createHash('sha256').update(reference).digest('hex'));
 assert.equal(Object.keys(catalog.teams).length,60);
 project.changes.teamVisuals=catalog;
 const restored=JSON.parse(JSON.stringify(project)),result=await buildDeluxeProject(base,restored),out=result.rom.slice(result.base.headerSize);
 assert.deepEqual(restored,project);assert.deepEqual(restored.changes.players,before.changes.players);assert.deepEqual(restored.changes.structure,before.changes.structure);
 assert.equal(out.length,0x400000);
 for(let slot=0;slot<60;slot++){
  const id=restored.changes.structure.teams[slot].plusId??DELUXE_PROJECT_TO_PLUS[slot],visual=catalog.teams[id];
  assert.deepEqual(Array.from(out.slice(0x218000+slot*192,0x218000+(slot+1)*192)),visual.selectionFlags);
  assert.deepEqual(Array.from(out.slice(0x230000+slot*256,0x230000+(slot+1)*256)),visual.pattern);
  for(let player=0;player<20;player++)assert.equal(out[0x17bd20+(slot*20+player)*7+6]&31,reference[0x150000+(id*20+player)*7+6]&31);
 }
 assert.equal((word(out,0x7fdc)^word(out,0x7fde)),65535);
 assert.equal(out.reduce((n,b)=>(n+b)&65535,0),word(out,0x7fde));
 const bad=structuredClone(project);bad.changes.teamVisuals.teams[59].pattern.pop();await assert.rejects(buildDeluxeProject(base,bad),/Identidade visual inválida/);
 assert.deepEqual(splitRom(base).rom,new Uint8Array(fs.readFileSync(basePath)).slice(result.base.headerSize));
});

test('Deluxe skin and hair records read correct native tables and write secondary colors to their respective loaders',{skip:!basePath||!process.env.ISSSD_DELUXE_MODULE_PROJECT},async()=>{
 const {deluxeVisualRow,deluxePlayerPalette}=await import('../src/core/deluxe-visual-preview.mjs');
 const file=new Uint8Array(fs.readFileSync(basePath)),base=splitRom(file).rom;
 for(let t=0;t<36;t++){
  const row=deluxeVisualRow(base,{changes:{}},t);
  if(row.skin)assert.equal(word(row.skin,0),9);
  if(row.hair)assert.equal(word(row.hair,0),1);
 }
 const p=JSON.parse(fs.readFileSync(process.env.ISSSD_DELUXE_MODULE_PROJECT)),built=await buildDeluxeProject(file,p),out=built.rom.slice(built.base.headerSize);
 const table=site=>((out[site+3]&127)*32768)+(word(out,site+1)&32767);
 const skin=table(0x5cfea),hair=table(0x5cffb);
 assert.notEqual(skin,hair);
 const data=(ptr,n)=>Array.from(out.slice(0x228000+(ptr&32767),0x228000+(ptr&32767)+n));
 // Private palette records live in CPU C5:E000..FFFF, PC 22E000..22FFFF.
 for(let t=0;t<p.changes.structure.teams.length;t++){
  const row=deluxeVisualRow(base,p,t);
  for(const [k,at,n] of [['skin',skin,12],['hair',hair,4]]){
   const ptr=word(out,at+t*2);
   if(!row[k])assert.equal(ptr,0);
   else {assert.ok(ptr>=0x6000&&ptr<0x8000);assert.deepEqual(data(ptr,n),row[k]);}
  }
  assert.equal(deluxePlayerPalette(row,1).length,16);
 }
});
