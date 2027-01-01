import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hairOverlayGeometry,applyHairOverlayGeometry,planHairOverlayCatalog,encodeHairGeometryMap,decodeHairGeometryMap,compactHairOverlayCatalog} from '../src/core/deluxe-hair-overlay-plan.mjs';
import {composeBodyHead,encodeBodySprite} from '../src/core/plus-bald-player-base.mjs';
import {PLAYER_BODY_CATALOG,PLAYER_POSE_CATALOG,readPlayerSprite,baldBodyPixels} from '../src/core/player-sprite-editor.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';
test('reuse one geometry for transparent, solid and mixed head pixels in all flip orientations',()=>{
 const record={id:'body',top:128,bottom:128,mounted:false};
 const body=Array.from({length:512},(_,i)=>i%7?4:0);
 const block=encodeBodySprite(record,body),original=block.slice();
 for(const flip of [0,64,128,192]){
  const pose={id:'pose',body:'body',frame:0,head:[4,4,0,flip],objects:[[8,8,0,16],[8,8,16,16|flip]]};
  const g=hairOverlayGeometry(record,pose,body);
  for(const head of [Array(64).fill(0),Array(64).fill(1),Array.from({length:64},(_,i)=>i%16)]){
   const result=applyHairOverlayGeometry(block,g,head);
   assert.deepEqual(result,encodeBodySprite(record,composeBodyHead(record,pose,body,head)));
   assert.deepEqual(block,original);
  }
  const catalog=planHairOverlayCatalog([record],[pose,{...pose,id:'other',frame:1}],()=>body);
  assert.equal(catalog.maps.length,1);assert.equal(catalog.mapBytes,128);assert.equal(catalog.descriptorBytes,10);
 }
});
test('reject malformed body, head and map before any write',()=>{
 const record={id:'a',top:32,bottom:0,mounted:false},block=encodeBodySprite(record,Array(512).fill(0)),geometry={map:new Uint16Array(64).fill(0xffff),flip:0};
 assert.throws(()=>applyHairOverlayGeometry(block,geometry,[]),/Cabelo/);
 const bad={...geometry,map:geometry.map.slice()};bad.map[0]=0;
 assert.throws(()=>applyHairOverlayGeometry(block,bad,Array(64).fill(1)),/Destino/);
 assert.throws(()=>applyHairOverlayGeometry(new Uint8Array(4).fill(255),geometry,Array(64).fill(1)),/Cabeçalho/);
});
test('compact map encoding preserves empty, descending, ascending, and raw maps',()=>{
 for(const map of [new Uint16Array(64).fill(0xffff),Uint16Array.from({length:64},(_,i)=>100-i),Uint16Array.from({length:64},(_,i)=>i*9),Uint16Array.from({length:64},(_,i)=>i%7===0?0xffff:i+100)]){
  const encoded=encodeHairGeometryMap(map);assert.deepEqual(decodeHairGeometryMap(encoded),map);
 }
 assert.throws(()=>decodeHairGeometryMap(Uint8Array.of(1,63,1,0,0)),/Trecho/);
 assert.throws(()=>decodeHairGeometryMap(Uint8Array.of(255)),/bruto/);
});
test('all native poses compose exactly from shared maps for arbitrary new hair frames',{skip:!process.env.ISSSD_DELUXE_ROM},()=>{
 const base=splitRom(new Uint8Array(fs.readFileSync(process.env.ISSSD_DELUXE_ROM))).rom;
 const bodies=new Map(PLAYER_BODY_CATALOG.map(r=>[r.id,{r,pixels:baldBodyPixels(r.id,readPlayerSprite(base,{kind:'body',id:r.id}).pixels)}]));
 const catalog=planHairOverlayCatalog(PLAYER_BODY_CATALOG,PLAYER_POSE_CATALOG,r=>bodies.get(r.id).pixels);
 assert.equal(catalog.descriptors.length,PLAYER_POSE_CATALOG.length);
 const packed=compactHairOverlayCatalog(catalog);
 for(const [i,map] of catalog.maps.entries())assert.deepEqual(decodeHairGeometryMap(packed.data.slice(packed.directory[i],packed.directory[i+1])),map);
 for(const [i,pose] of PLAYER_POSE_CATALOG.entries()){
  const {r,pixels}=bodies.get(pose.body),block=encodeBodySprite(r,pixels),d=catalog.descriptors[i],geometry={...d,map:catalog.maps[d.mapId]};
  for(const head of [Array.from({length:64},(_,i)=>(i+pose.frame+1)&15),Array(64).fill(1)]){
   assert.deepEqual(applyHairOverlayGeometry(block,geometry,head),encodeBodySprite(r,composeBodyHead(r,pose,pixels,head)),pose.id);
  }
 }
 console.log('Map budget:',JSON.stringify({maps:catalog.maps.length,mapBytes:catalog.mapBytes,descriptorBytes:catalog.descriptorBytes,newHairBytes:16*24*32,total:catalog.mapBytes+catalog.descriptorBytes+16*24*32,compactMaps:packed.bytes,compactTotal:packed.bytes+catalog.descriptorBytes+16*24*32}));
});
