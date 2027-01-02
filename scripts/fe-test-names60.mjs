import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';

const dir=process.env.FE_ROMS??'C:/EMULADORES/Super Nintendo/JOGOS';
const usa=new Uint8Array(fs.readFileSync(path.join(dir,'International Superstar Soccer Deluxe (USA).sfc')));
import {addPlusCatalogGroup,availablePlusTeams} from '../src/core/deluxe-group-catalog.mjs';
let p=await createDeluxeProject(usa);
const saved=JSON.parse(fs.readFileSync(process.env.FE_PROJECT??'Deluxe.issdproj'));
const count=Number(process.env.FE_TEAMS??60);
assert.ok([42,48,54,60].includes(count));
if(count===60){
 for(const k of ['structure','players'])p.changes[k]=saved.changes[k];
}else{
 for(let n=36;n<count;n+=6)p=addPlusCatalogGroup(usa,p,availablePlusTeams(p).slice(0,6).map(t=>t.plusId));
 p.changes.players=Object.fromEntries(Object.entries(saved.changes.players).filter(([key])=>Number(key.split(':')[0])<count));
}
p.changes.players[(count-1)+':19'].name='ABCDEFGHIJKL';
assert.equal(p.changes.structure.teams.length,count);
assert.equal(Object.keys(p.changes.players).length,count*20);
p.changes.players['0:0'].name='ALBUQUERQUES';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fe60-'));
const file=path.join(temp,'names.sfc');
try{
 for(const enabled of [true,false]){
  if(enabled)p.changes.internalNames=true;
  else delete p.changes.internalNames;
  const {rom}=await buildDeluxeProject(usa,JSON.parse(JSON.stringify(p)));
  assert.equal(rom.length,0x400000);
  assert.equal(rom[0x7fd7],12);
  assert.equal(rom.reduce((n,v)=>n+v,0)&65535,rom[0x7fde]+256*rom[0x7fdf]);
  const end=0x228000+240*count;
  assert.deepEqual([...rom.slice(end-12,end)],Array.from('ABCDEFGHIJKL',c=>c.charCodeAt(0)+39));
  assert.equal(rom[0x7fd8],6);
  assert.equal(rom[0x51b28],enabled?0x5c:usa[0x51b28]);
  assert.deepEqual([...rom.slice(0x228000,0x22800c)],Array.from('ALBUQUERQUES',c=>c.charCodeAt(0)+39));
  fs.writeFileSync(file,rom);
  console.log(count,enabled,rom.length);
  execFileSync('python',['-B','scripts/fe_pad.py','usa',enabled?'opt60':'off60'],{
   stdio:'inherit',env:{...process.env,FE_TEST_ROM:file}
  });
 }
}finally{fs.rmSync(file,{force:true});fs.rmdirSync(temp);}
