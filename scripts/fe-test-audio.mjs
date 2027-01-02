import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {selectedJapan,commentIds,importJapan,installJapan,extras,sampleJapan} from '../src/core/deluxe-japan-audio.mjs';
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
assert.equal(get('comments').value,'off');
assert.equal(get('preview').disabled,true);
get('import').files=[{arrayBuffer:async()=>jp.buffer}];
await get('import').onchange();
assert.equal(project.changes.japaneseAudio,undefined);
await get('hear').onclick();
await get('preview').onclick();
assert.equal(heard,2);
for(const [n,c] of [[false,false],[true,false],[false,true],[true,true]]){
 for(const [k,b] of [['narration',n],['comments',c]]){
  get(k).value=b?'on':'off';
  get(k).onchange();
  assert.equal(project.changes.japaneseAudio?.[k]??false,b);
 }
 const active=project.changes.japaneseAudio;
 assert.equal(!!active?.clips[570],c);
 assert.equal(!!active?.clips[315],n);
 for(const id of Object.keys(active?.clips??{}))sampleJapan(active,id);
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
const pack=project.changes.japaneseAudio;
if(process.env.FE_PACKED_ROM){
 const base=new Uint8Array(fs.readFileSync(process.env.FE_PACKED_ROM));
 assert.equal(base.length,0x400000);
 const compact=installJapan(base,pack);
 assert.equal(compact.length,0x400000);
 const originalVoices=await build();
 const index=(compact[0x3fe3]&127)*32768+0x1d98;
 const clip=(rom,i)=>{
  const pc=rom[i]|(rom[i+1]&127)<<8|(rom[i+2]&127)<<15;
  const length=2+3*(rom[pc]|rom[pc+1]<<8);
  assert.ok((pc&32767)+length<=32768);
  return rom.slice(pc,pc+length);
 };
 for(let i=1;i<=74+extras.length;i++){
  const reference=i>=71&&i<=74?base:originalVoices;
  const table=reference===base?0x11d98:(reference[0x3fe3]&127)*32768+0x1d98;
  assert.deepEqual(clip(compact,index+i*3),clip(reference,table+i*3));
 }
 if(process.env.FE_TEST_COMMENTS){
  const comments=selectedJapan(pack.clips,false,true);
  const snapshot=base.slice(),rom=installJapan(base,comments);
  assert.deepEqual(base,snapshot);
  assert.equal(rom.length,0x400000);
  const table=(rom[0x3fe3]&127)*32768+0x1d98;
  for(let i=1;i<=74;i++){
   const before=clip(base,0x11d98+i*3),after=clip(rom,table+i*3);
   let end=2;
   do{end+=9;assert.ok(end<=before.length);}while(!(before[end-9]&1));
   assert.deepEqual(after.slice(2),before.slice(2,i>70?before.length:end));
  }
  for(const id of commentIds){
   assert.deepEqual(clip(rom,table+3*(75+extras.indexOf(id))),sampleJapan(comments,id));
  }
  const read=(b,i)=>b[i]|b[i+1]<<8;
  for(let i=0;i<1200;i++){
   const at=0x2b0000+read(rom,0x2b8000+2*i);
   assert.deepEqual(rom.slice(at,at+32),base.slice(0x2b8000+32*i,0x2b8020+32*i));
  }
  for(let i=0;i<128;i++){
   const at=0x2a0200+4*i,pc=(base[at+2]&127)*32768+(read(base,at)&32767);
   const list=0x258000+read(rom,at);
   for(let k=0;k<176;k++){
    const tile=0x250000+read(rom,list+2*k);
    assert.deepEqual(rom.subarray(tile,tile+16),base.subarray(pc+k*16,pc+k*16+16));
   }
  }
  const bad=base.slice();bad[0x177e55]^=1;
  assert.equal(installJapan(bad,comments).length,0x800000);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fe-comments-'));
  const file=path.join(temp,'comments.sfc');
  try{
   fs.writeFileSync(file,rom);
   execFileSync('python',['-B','scripts/fe_pad.py','usa','jpvoices'],{
    stdio:'inherit',env:{...process.env,FE_TEST_ROM:file,FE_EXTRAS:extras.join(','),FE_COMMENTS_ONLY:'1'}
   });
  }finally{fs.rmSync(file,{force:true});fs.rmdirSync(temp);}
  console.log('Comments only: all BRR streams, flags and close-up palettes verified');
 }
 console.log('Compact voice slots and effects match the uncompressed build');
}
// No free expansion banks, even though a large interior range looks blank.
const full=new Uint8Array(0x400000);
full.set(original);
full.fill(255,0x280100,0x287fff);
const extended=installJapan(full,pack);
assert.equal(extended.length,0x800000);
assert.equal(extended[0x407fd7],13);
assert.deepEqual(extended.subarray(0x400000,0x600000),extended.subarray(0,0x200000));
assert.deepEqual(extended.subarray(0x200000,0x400000),full.subarray(0x200000));
assert.ok(extended[0x3fe3]>=0x50&&extended[0x3fe3]<0x70);
get('slot').value='1';
get('call').value='312';
get('assign').onclick();
const customized=await build();
const at=(customized[0x3fe3]&127)*32768+0x1d98;
assert.deepEqual(customized.slice(at+3,at+6),customized.slice(at+6,at+9));
get('default').onclick();
assert.equal(get('call').value,'315');
const conflict=original.slice();
conflict[0x3549f]^=1;
assert.throws(()=>installJapan(conflict,pack),/Conflito/);
get('remove').onclick();
assert.deepEqual(await build(),original);
console.log('OK: import, preview, export, conflict and removal');
