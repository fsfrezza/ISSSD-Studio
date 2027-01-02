import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createDeluxeProject,buildDeluxeProject} from '../src/core/deluxe-project.mjs';

const dir=process.env.FE_ROMS??'C:/EMULADORES/Super Nintendo/JOGOS';
const usa=new Uint8Array(fs.readFileSync(path.join(dir,'International Superstar Soccer Deluxe (USA).sfc')));
const p=await createDeluxeProject(usa);
const saved=JSON.parse(fs.readFileSync(process.env.FE_PROJECT??'Deluxe.issdproj'));
for(const k of ['structure','players'])p.changes[k]=saved.changes[k];
assert.equal(p.changes.structure.teams.length,60);
assert.equal(Object.keys(p.changes.players).length,1200);
p.changes.players['0:0'].name='ALBUQUERQUES';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fe60-'));
const file=path.join(temp,'names.sfc');
try{
 for(const enabled of [true,false]){
  if(enabled)p.changes.internalNames=true;
  else delete p.changes.internalNames;
  const {rom}=await buildDeluxeProject(usa,JSON.parse(JSON.stringify(p)));
  assert.equal(rom[0x7fd8],6);
  assert.equal(rom[0x51b28],enabled?0x5c:usa[0x51b28]);
  assert.deepEqual([...rom.slice(0x228000,0x22800c)],Array.from('ALBUQUERQUES',c=>c.charCodeAt(0)+39));
  fs.writeFileSync(file,rom);
  execFileSync('python',['-B','scripts/fe_pad.py','usa',enabled?'opt60':'off60'],{
   stdio:'inherit',env:{...process.env,FE_TEST_ROM:file}
  });
 }
}finally{fs.rmSync(file,{force:true});fs.rmdirSync(temp);}
