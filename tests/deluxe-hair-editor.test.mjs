import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDeluxeProject,buildDeluxeProject,splitRom} from '../src/core/deluxe-project.mjs';
import {DELUXE_SKIN_TONES,deluxeSkinToneRamp,decodeNativeHairTile} from '../src/core/player-appearance.mjs';
import {hairFrame,setDeluxeHairFrame,validateDeluxeHairEdits} from '../src/core/deluxe-hair-editor.mjs';
import {encodeHairTile} from '../src/core/plus-custom-hair.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
import {deluxePlayerPicture} from '../src/core/deluxe-visual-preview.mjs';
const fixture=process.env.ISSSD_DELUXE_ROM,projectPath=process.env.ISSSD_DELUXE_MODULE_PROJECT;
test('seven distinct RGB555 skin presets with five outfield and four keeper shades',()=>{
 assert.equal(DELUXE_SKIN_TONES.length,7);
 const ramps=DELUXE_SKIN_TONES.map(t=>deluxeSkinToneRamp(t.id));
 assert.equal(new Set(ramps.map(JSON.stringify)).size,7);
 for(const t of DELUXE_SKIN_TONES){assert.equal(deluxeSkinToneRamp(t.id).length,5);assert.equal(deluxeSkinToneRamp(t.id,true).length,4);}
 assert.throws(()=>deluxeSkinToneRamp('unknown'),/desconhecido/);
});
test('hair edit validation rejects invalid style, frame, pixel count and palette index',()=>{
 validateDeluxeHairEdits({'15:23':Array(64).fill(1)});
 for(const k of ['0:0','16:0','1:24','01:2','__proto__'])assert.throws(()=>validateDeluxeHairEdits({[k]:Array(64).fill(1)}),/inválido/);
 assert.throws(()=>validateDeluxeHairEdits({'1:0':[1]}),/inválido/);
 assert.throws(()=>validateDeluxeHairEdits({'1:0':Array(64).fill(16)}),/inválido/);
});
test('hair graphics survive partial player export and do not change other modules',{skip:!fixture},async()=>{
 const file=new Uint8Array(fs.readFileSync(fixture)),p=await createDeluxeProject(file),base=splitRom(file).rom;
 const pixels=hairFrame(base,null,1,4);pixels[0]=pixels[0]===1?2:1;p.changes.hairSpriteEdits=setDeluxeHairFrame(base,null,1,4,pixels);
 const source=structuredClone(p);source.changes.internalTitle='OTHER';delete source.changes.hairSpriteEdits;const module=exportDeluxeModule(p,'players');const target=importDeluxeModule(source,'players',JSON.parse(JSON.stringify(module)));assert.deepEqual(target.changes.hairSpriteEdits,p.changes.hairSpriteEdits);assert.equal(target.changes.internalTitle,'OTHER');
 assert.deepEqual(setDeluxeHairFrame(base,target.changes.hairSpriteEdits,1,4,decodeNativeHairTile(base,1,4)),{});
});
test('native hairstyle edits produce exact ROM tile bytes and actual preview, without modifying other graphics',{skip:!fixture||!projectPath},async()=>{
 const file=new Uint8Array(fs.readFileSync(fixture)),p=JSON.parse(fs.readFileSync(projectPath)),base=splitRom(file).rom;
 const frame=4,pixels=hairFrame(base,null,1,frame),i=pixels.findIndex(v=>v===1);assert.ok(i>=0);pixels[i]=5;
 p.changes.hairSpriteEdits=setDeluxeHairFrame(base,null,1,frame,pixels);
 const before=deluxePlayerPicture(base,{hair:1,direction:'Down'}),after=deluxePlayerPicture(base,{hair:1,direction:'Down',hairEdits:p.changes.hairSpriteEdits});assert.notDeepEqual(before.pixels,after.pixels);
 const built=await buildDeluxeProject(file,p),out=built.rom.slice(built.base.headerSize),at=0xed6d,ptr=base[at]|base[at+1]<<8|base[at+2]<<16,pc=(ptr>>>16&127)*32768+(ptr&32767)+frame*32;
 assert.deepEqual(out.slice(pc,pc+32),encodeHairTile(pixels));
 assert.deepEqual(out.slice(pc+32,pc+64),base.slice(pc+32,pc+64));
});
test('custom composed hairstyle accepts local pixels and builds with the expanded project',{skip:!fixture||!projectPath},async()=>{
 const file=new Uint8Array(fs.readFileSync(fixture)),p=JSON.parse(fs.readFileSync(projectPath)),base=splitRom(file).rom;
 const pixels=hairFrame(base,null,15,4),i=pixels.findIndex(v=>v===1);assert.ok(i>=0);pixels[i]=5;
 p.changes.hairSpriteEdits=setDeluxeHairFrame(base,null,15,4,pixels);const built=await buildDeluxeProject(file,p);
 assert.equal(built.rom.length%0x8000,0);assert.ok(built.rom.length>=0x400000);
});
