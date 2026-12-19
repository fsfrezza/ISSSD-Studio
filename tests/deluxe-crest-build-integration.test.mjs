import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deluxeTeamAbbreviation,ensureDeluxeTeamAbbreviations} from '../src/core/deluxe-team-abbreviation.mjs';
import {buildDeluxeProject} from '../src/core/deluxe-project.mjs';
import {decodeCrest4bpp} from '../src/core/deluxe-crest-4bpp.mjs';
import {selectionGridRecords} from '../src/core/deluxe-selection-grid.mjs';
import {deluxeNationalArtwork} from '../src/core/deluxe-national-artwork.mjs';
import {MIXED_SCREEN_OPTIONS,selectionFlagPoster,selectionFormationDrafts} from '../src/core/deluxe-selection-runtime.mjs';

const romPath=process.env.ISSSD_DELUXE_ROM;
const projectPath=process.env.ISSSD_DELUXE_PROJECT;
test('real 60-team project exports the applied layout and preserves the classic build', {skip:!romPath||!projectPath},async()=>{
 const rom=Uint8Array.from(fs.readFileSync(romPath));
 const project=JSON.parse(fs.readFileSync(projectPath,'utf8'));
 const pristine=await buildDeluxeProject(rom,project);
 assert.equal(pristine.rom.length,0x400000);
 assert.equal(pristine.crestStorage,null);
 const crest={width:32,height:32,colors:[0,...Array.from({length:15},(_,i)=>((i+1)*1027)&32767)],pixels:Array.from({length:1024},(_,i)=>i%16)};
 project.changes.identityAssets={enabled:true,teams:Object.fromEntries(Array.from({length:60},(_,i)=>[i,{useCrest:true,crest:{...crest,colors:crest.colors.map((color,index)=>index?(color+i*117)&32767:0)}}]))};
 project.changes.selectionLayout={mode:'optimized',secondaryFlag:true};
 const draft=await buildDeluxeProject(rom,project);
 assert.deepEqual(draft.rom,pristine.rom);
 project.changes.selectionLayoutApplied={mode:'optimized',secondaryFlag:true};
 const result=await buildDeluxeProject(rom,project);
 assert.equal(result.rom.length,0x400000);
 assert.equal(result.crestStorage?.records,60);
 oneSelectionPanelPerTeam(project);
 const grid=selectionGridRecords(rom,project);
 assert.equal(grid.flat().length,60);
 assert.ok(grid.flat().every(({tiles})=>tiles.length===512));
 const corner=grid[project.changes.structure.groups[0][0]][0];
 assert.deepEqual(corner.palette.slice(1,7),Array(6).fill(0xffff));
 const edited=result.rom;
 assert.equal(edited[0x2afa0],0x5c);
 assert.equal(edited[0x2af59],0x22);
 assert.equal(edited[0x3078d],0x22);
 assert.notDeepEqual(edited.slice(0x2af59,0x2af60),pristine.rom.slice(0x2af59,0x2af60));
 assert.deepEqual(edited.slice(0x2afa4,0x2b000),pristine.rom.slice(0x2afa4,0x2b000));
 const sum=edited.reduce((s,b)=>(s+b)&65535,0);
 assert.equal(sum,edited[0x7fde]|edited[0x7fdf]<<8);
 const offset=address=>((address>>>16&127)<<15)|(address&32767);
 const table=offset(result.crestStorage.directoryCpu);
 const pc=offset(edited[table]|edited[table+1]<<8|edited[table+2]<<16);
 assert.deepEqual(decodeCrest4bpp(edited.slice(pc,pc+512),edited.slice(pc+512,pc+544)).pixels,crest.pixels);

 project.changes.selectionLayoutApplied={mode:'classic',secondaryFlag:true};
 const restored=await buildDeluxeProject(rom,project);
 assert.deepEqual(restored.rom,pristine.rom);


 project.changes.selectionLayoutApplied={mode:'mixed',secondaryFlag:true,flagAboveCrest:true,nativeArtwork:true};
 project.changes.identityAssets={display:{selection:'flag'}};
 ensureDeluxeTeamAbbreviations(project);
 const england=project.changes.structure.teams.find(team=>team.name.toUpperCase()==='INGLATERRA');
 if(england){
  assert.equal(deluxeTeamAbbreviation({name:'Inglaterra'}),'ING');
  england.abbreviation='ENG';
  ensureDeluxeTeamAbbreviations(project);
  assert.equal(england.abbreviation,'ENG');
 }
 const national=await buildDeluxeProject(rom,project);
 assert.equal(national.rom[0x3078d],0x22);
 assert.equal(national.crestStorage,null);
 const nationalBytes=Buffer.from(national.rom);
 const selected=project.changes.selectionLayoutApplied;
 const disabled={...selected,...Object.fromEntries(Object.keys(MIXED_SCREEN_OPTIONS).map(key=>[key,false]))};
 const optional=await buildDeluxeProject(rom,{...project,changes:{...project.changes,selectionLayoutApplied:disabled}});
 // The mixed grid remains while the other screens keep their original hooks.
 assert.equal(optional.rom[0x3078d],0x22);
 for(const [at,length] of [[0x3b0a6,2],[0x347e1,2],[0x5a385,6],[0x120db4,7],[0x1baab,4]])
  assert.deepEqual(optional.rom.slice(at,at+length),pristine.rom.slice(at,at+length));

 assert.equal(nationalBytes.readUInt16LE(0x347e1),0xfdb0);
 assert.deepEqual([...nationalBytes.subarray(0x3acb0,0x3acb4)],[0x42,0xd2,0x1d,0x09]);
 if(project.changes.improvements.includes('match-hour'))
  assert.deepEqual(nationalBytes.subarray(0x3fcd0,0x3fcd4),nationalBytes.subarray(0x3acb0,0x3acb4));
 assert.equal(nationalBytes.readUInt16LE(0x5a62b),0x58a4);
 assert.equal(nationalBytes.readUInt16LE(0x5a650),0x58b8);
 assert.equal(pristine.rom[0x5a385],0x20);
 assert.equal(nationalBytes.readUIntLE(0x5a386,3),0xd4c800);
 assert.equal(nationalBytes.readUIntLE(0x120db5,3),0x8af9a0);
 assert.equal(nationalBytes.readUIntLE(0x111f1,3),Buffer.from(rom).readUIntLE(0x111f1,3));
 assert.deepEqual([...nationalBytes.subarray(0x17fcb,0x17fd1)],[0xb0,0x64,0,0xfb,0x8a,0xff]);
 assert.deepEqual([...nationalBytes.subarray(0x39a89,0x39a8c)],[0x76,6,0x77]);
 assert.deepEqual([...nationalBytes.subarray(0x39a98,0x39a9b)],[0x7c,6,0x7d]);
 assert.equal(nationalBytes.readUInt16LE(0x3b0a6),0xffb0);
 assert.equal(nationalBytes.readUInt16LE(0x5a8ed),0xe818);
 // The three matching sections (flags, names, and statistics labels)
 // are each handled by their own native screen routine.
 assert.deepEqual([...nationalBytes.slice(0x1baab,0x1baaf)],[0x22,0,0xfe,0xae]);
 if(project.changes.improvements.includes('stadium-layout')){
  assert.equal(nationalBytes.readUInt16LE(0x3b162),0xff50);
  assert.deepEqual([...nationalBytes.subarray(0x3a60d,0x3a611)],[0x12,0x40,0xec,0x40]);
  assert.deepEqual([...nationalBytes.subarray(0x17f61,0x17f6c)],[0x40,0x27,0,0xfc,0x8a,0xb0,0x64,0,0xfd,0x8a,0xff]);
  assert.deepEqual([...nationalBytes.slice(0x3b173,0x3b179)],[0,0xfb,0xc5,0,11,2]);
  assert.deepEqual(nationalBytes.slice(0x121fca,0x121fce),Buffer.from(rom.slice(0x121fca,0x121fce)));
  assert.equal(nationalBytes.readUIntLE(0x121fb6,3),0xaeffb0);
  assert.deepEqual(national.rom.slice(0x121fce,0x121fd2),rom.slice(0x121fce,0x121fd2));
 }
 const assertSafeBank=address=>assert.ok((address>>>16)<0xf0||(address>>>16)>0xf3,
  'selection references a ZSNES 1.42 SRAM bank: '+address.toString(16));
 const posterLoader=nationalBytes.readUIntLE(0x2afa1,3);
 assertSafeBank(posterLoader);
 const posters=nationalBytes.readUIntLE(offset(posterLoader)+5,3)-2;
 assertSafeBank(posters);
 for(let i=0;i<60;i++)assertSafeBank(nationalBytes.readUIntLE(offset(posters)+i*4,3));
 // LDA $06; LSR four times; TAX; LDA long,X. One table per grid position.
 const gridLookup=Buffer.from([0xa5,6,0x4a,0x4a,0x4a,0x4a,0xaa,0xbf]);
 let count=0;
 for(let at=nationalBytes.indexOf(gridLookup,0x200000);at!==-1;at=nationalBytes.indexOf(gridLookup,at+gridLookup.length)){
  const gridTable=nationalBytes.readUIntLE(at+gridLookup.length,3)-2;
  assertSafeBank(gridTable);
  for(let slot=0;slot<60;slot++)assertSafeBank(nationalBytes.readUIntLE(offset(gridTable)+slot*4,3));
  count++;
 }
 assert.equal(count,6);
 const brazil=deluxeNationalArtwork(30,'flag');
 const flags=selectionFormationDrafts(rom,project);
 assert.deepEqual(flags[30],selectionFlagPoster(brazil));
 assert.ok(flags[30].pixels.every(Boolean));
 const swiss=flags[15];
 assert.equal(swiss.colors[swiss.pixels[0]],0);
 assert.notEqual(swiss.colors[swiss.pixels[32*96+48]],0);
 const swissRow=swiss.pixels.slice(0,96).map(index=>swiss.colors[index]!==0);
 assert.equal(swissRow.indexOf(true),12);
 assert.equal(swissRow.lastIndexOf(true),83);
 assert.equal(Object.keys(flags).length,60);
 const nationalGrid=selectionGridRecords(rom,project);
 assert.equal(nationalGrid.flat().length,60);
 const second=Object.values(nationalGrid).map(row=>row[1]).find(Boolean);
 assert.deepEqual(second.palette.slice(1,7),Array(6).fill(0xffff));
 assert.notDeepEqual(nationalGrid[30][0].tiles,grid[30][0].tiles);
 for(const id of Array.from({length:54},(_,i)=>i)){
  for(const kind of ['flag','crest']){
   const art=deluxeNationalArtwork(id,kind);
   assert.equal(art.pixels.length,art.width*art.height);
   assert.ok(art.pixels.some(Boolean));
  }
 }

 function oneSelectionPanelPerTeam(project){
  const panels=selectionFormationDrafts(rom,project);
  assert.equal(Object.keys(panels).length,60);
  assert.ok(Object.values(panels).every(panel=>panel.width===96&&panel.height===64));
  const mixed={...project,changes:{...project.changes,selectionLayoutApplied:{mode:'mixed',secondaryFlag:true}}};
  assert.notDeepEqual(selectionFormationDrafts(rom,mixed),panels);
  mixed.changes.selectionLayoutApplied.secondaryFlag=false;
  assert.deepEqual(selectionFormationDrafts(rom,mixed),panels);
 }
});
