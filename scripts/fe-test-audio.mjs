import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {importJapan,installJapan,extras,sampleJapan} from '../src/core/deluxe-japan-audio.mjs';
import {installJapanAudio} from '../deluxe-editor/japan-audio.mjs';

const dir=process.env.FE_ROMS??'C:/EMULADORES/Super Nintendo/JOGOS';
const read=re=>new Uint8Array(fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(n=>re.test(n)))));
const usa=read(/Deluxe \(USA\)\.sfc$/),jp=read(/Jikkyou.*Fighting.*sfc$/);
assert.throws(()=>importJapan(usa));
const project=await createDeluxeProject(usa);
const build=async()=> (await buildDeluxeProject(usa,project)).rom;
const original=await build();
const fields={};
globalThis.Option=class {constructor(label,value){this.value=value;}};
globalThis.document={
 querySelector:()=>({prepend(){}}),
 createElement:()=>({querySelector:key=>fields[key]??={add(o){this.value??=o.value;}}})
};
const get=k=>fields['[data-'+k+']'];
let heard=0;
installJapanAudio(()=>project,()=>heard++,()=>{})();
assert.ok(get('comments').disabled);
get('import').files=[{arrayBuffer:async()=>jp.buffer}];
await get('import').onchange();
const pack=project.changes.japaneseAudio;
assert.equal(pack.comments,false);
assert.equal(pack.narration,false);
for(const id of Object.keys(pack.clips))sampleJapan(pack,id);
await get('hear').onclick();
await get('preview').onclick();
assert.equal(heard,2);
for(const [n,c] of [[false,false],[true,false],[false,true],[true,true]]){
 for(const [k,b] of [['narration',n],['comments',c]]){
  get(k).value=b?'on':'off';
  get(k).onchange();
  assert.equal(pack[k],b);
 }
 const rom=await build();
 if(!n&&!c){assert.deepEqual(rom,original);continue;}
 assert.equal(rom.length,0x400000);
 assert.equal(rom[0x3549f],c?0x22:original[0x3549f]);
 assert.equal(rom.reduce((a,b)=>a+b,0)&65535,rom[0x7fde]+256*rom[0x7fdf]);
 if(!n||!c)continue;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fe-'));
 const file=path.join(temp,'voices.sfc');
 try{
  fs.writeFileSync(file,rom);
  execFileSync('python',['-B','scripts/fe_pad.py','usa','jpvoices'],{
   stdio:'inherit',env:{...process.env,FE_TEST_ROM:file,FE_EXTRAS:extras.join(',')}
  });
 }finally{fs.rmSync(file,{force:true});fs.rmdirSync(temp);}
}
const conflict=original.slice();
conflict[0x3549f]^=1;
assert.throws(()=>installJapan(conflict,pack),/Conflito/);
get('remove').onclick();
assert.deepEqual(await build(),original);
console.log('OK: import, preview, export, conflict and removal');
