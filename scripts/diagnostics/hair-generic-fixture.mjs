// Diagnostic only. Derive geometry from locally supplied inputs; the output
// is transient and must not be committed. All new hair patterns are synthetic.
import fs from 'node:fs';
import {PLAYER_BODY_CATALOG as bodies,PLAYER_POSE_CATALOG as poses,readPlayerSprite,baldBodyPixels} from '../../src/core/player-sprite-editor.mjs';
import {encodeBodySprite} from '../../src/core/plus-bald-player-base.mjs';
import {hairOverlayGeometry,encodeHairGeometryMap} from '../../src/core/deluxe-hair-overlay-plan.mjs';
import {splitRom} from '../../src/core/deluxe-project.mjs';
const [basePath,compiledPath]=process.argv.slice(2);
if(!basePath||!compiledPath)throw Error('Usage: hair-generic-fixture.mjs BASE COMPILED');
const base=splitRom(new Uint8Array(fs.readFileSync(basePath))).rom,compiled=new Uint8Array(fs.readFileSync(compiledPath));
const records=new Map(bodies.map(r=>[r.id,r])),cache=new Map(),mapIds=new Map(),maps=[],descriptors=[];
for(const pose of poses){
 if(!pose.head||pose.frame<0)continue;
 const r=records.get(pose.body);
 if(!cache.has(r.id)){
  const pixels=baldBodyPixels(r.id,readPlayerSprite(base,{kind:'body',id:r.id}).pixels),block=encodeBodySprite(r,pixels);
  if(!block.every((v,i)=>compiled[r.pc+i]===v))throw Error('Bald block differs: '+r.id);
  cache.set(r.id,pixels);
 }
 const g=hairOverlayGeometry(r,pose,cache.get(r.id)),key=g.map.join(',');
 let mapId=mapIds.get(key);
 if(mapId===undefined){mapId=maps.length;mapIds.set(key,mapId);maps.push(Array.from(encodeHairGeometryMap(g.map)));}
 descriptors.push({id:parseInt(pose.id.slice(2),16),source:r.pc,top:r.top,bottom:r.bottom,frame:g.frame,flip:g.flip,mapId});
}
const frames=[];
for(let style=16;style<32;style++)for(let frame=0;frame<24;frame++){
 const pixels=Array.from({length:64},(_,i)=>((i*3+(i>>3)*(style-15)+style*7+frame*5)^(i>>(style%3)))&15);
 frames.push(...Array.from({length:32},(_,i)=>pixels[2*i]|pixels[2*i+1]<<4));
}
const roster=Array(60*20).fill(255);
for(const t of [31,2])for(let r=1;r<20;r++)if(r!==11)roster[t*20+r]=16+((t+r)%16);
process.stdout.write(JSON.stringify({descriptors,maps,frames,roster}));
