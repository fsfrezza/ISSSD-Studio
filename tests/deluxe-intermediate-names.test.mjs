import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildDeluxeProject,createDeluxeProject} from '../src/core/deluxe-project.mjs';
import {addDeluxeStructureGroup,STRUCTURE_LAYOUT} from '../src/core/deluxe-structure.mjs';
import {deluxePlayerOffsets} from '../src/core/deluxe-players.mjs';
import {encodeTallMenuChar} from '../src/core/plus-player-name.mjs';

const fixture=process.env.ISSSD_DELUXE_ROM;
test('Intermediate squads preserve names through group growth, keyboard toggles and password saves',{skip:!fixture},async()=>{
 const file=new Uint8Array(fs.readFileSync(fixture));
 const p=await createDeluxeProject(file);
 const c=p.changes;
 c.players={};
 c.improvements=['password-save'];
 for(const n of [42,48,54]){
  c.structure=addDeluxeStructureGroup(file,c.structure);
  for(let i=0;i<5;i++)c.players[(n-1)+':'+(19-i)]={name:'ABCDEFGHIJKL'.slice(0,12-i)};
  for(const keyboard of [false,true]){
   c.internalNames=keyboard;
   const {rom}=await buildDeluxeProject(file,JSON.parse(JSON.stringify(p)));
   assert.equal(rom.length,0x400000);
   assert.equal(rom[0x7fd8],6);
   assert.equal(rom[0x51b28],keyboard?0x5c:file[0x51b28]);
   for(const [key,{name}] of Object.entries(c.players)){
    const [team,player]=key.split(':').map(Number);
    const index=team*20+player,seed=0x228000+index*12;
    assert.equal(deluxePlayerOffsets(rom,team,player).name,STRUCTURE_LAYOUT.expandedNames+index*8);
    assert.deepEqual([...rom.slice(seed,seed+12)],Array.from(name,encodeTallMenuChar).concat(Array(12-name.length).fill(0)));
   }
  }
 }
 c.players['53:19'].name='ABCDEFGHIJKLM';
 await assert.rejects(buildDeluxeProject(file,p),/12 caracteres/);
});
