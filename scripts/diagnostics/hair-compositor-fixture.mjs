// Diagnostic fixture: derive placement from the user's locally supplied ROM,
// use only synthetic pixel patterns, and never export a game asset.
import fs from 'node:fs';
import {PLAYER_BODY_CATALOG,PLAYER_POSE_CATALOG,readPlayerSprite,baldBodyPixels} from '../../src/core/player-sprite-editor.mjs';
import {encodeBodySprite,composeBodyHead} from '../../src/core/plus-bald-player-base.mjs';
import {hairOverlayGeometry,applyHairOverlayGeometry,encodeHairGeometryMap} from '../../src/core/deluxe-hair-overlay-plan.mjs';
import {splitRom} from '../../src/core/deluxe-project.mjs';
const [basePath,compiledPath,pattern='1',mode='single',batch='0']=process.argv.slice(2);
if(!basePath||!compiledPath||!['1','2'].includes(pattern)||!['single','multi','multi-coverage','roster'].includes(mode))throw Error('Usage: hair-compositor-fixture.mjs BASE COMPILED [1|2] [single|multi|multi-coverage|roster] [roster batch 0..3]');
if(!/^[0-3]$/.test(batch))throw Error('Invalid roster batch');
const base=splitRom(new Uint8Array(fs.readFileSync(basePath))).rom,compiled=new Uint8Array(fs.readFileSync(compiledPath));
function fixture(id,actor,nativeBank,nativePointer,stage,pattern){
const pose=PLAYER_POSE_CATALOG.find(p=>p.id===id),r=PLAYER_BODY_CATALOG.find(r=>r.id===pose.body);
const pixels=baldBodyPixels(r.id,readPlayerSprite(base,{kind:'body',id:r.id}).pixels),block=encodeBodySprite(r,pixels);
if(!block.every((v,i)=>compiled[r.pc+i]===v))throw Error('Compiled bald body differs from diagnostic reference');
const g=hairOverlayGeometry(r,pose,pixels);
// Two synthetic test patterns (not proposed haircut artwork). The second
// exercises all four bitplanes, including transparent pixels.
const head=Array.from({length:64},(_,i)=>typeof pattern==='number'?((i*3+(i>>3)*(pattern-15)+pattern*7)^(i>>(pattern%3)))&15:pattern==='1'?(i%8+3*(i>>3))%5===0?1:0:((i*3+5)%16));
const drawOrder=Array.from({length:64},(_,i)=>head[(g.flip&128?7-(i>>3):i>>3)*8+(g.flip&64?7-(i&7):i&7)]);
const output=applyHairOverlayGeometry(block,g,head);
const reference=encodeBodySprite(r,composeBodyHead(r,pose,pixels,head));
if(!output.every((v,i)=>v===reference[i]))throw Error('Reference parity failed');
return {descriptor:parseInt(pose.id.slice(2),16),actor,nativePointer,nativeBank,stage,source:r.pc,top:r.top,bottom:r.bottom,map:Array.from(g.map),compactMap:Array.from(encodeHairGeometryMap(g.map)),flip:g.flip,headPacked:Array.from({length:32},(_,i)=>head[2*i]|head[2*i+1]<<4),drawOrder,expected:Array.from(output),changed:output.reduce((n,v,i)=>n+Number(v!==block[i]),0),pattern:Number(pattern)};
}
const first=fixture('82C384',0x1900,0xeb,0x99c0,0xec00,pattern);
const fixtures=mode==='single'?first:[first,
 fixture('82C37B',0x1900,0xeb,0x97dc,0xec00,pattern),
 fixture('82A749',0x0c00,0xe5,0x8d60,0xdb00,pattern==='1'?'2':'1'),
 fixture('82A752',0x0c00,0xe5,0x8f44,0xdb00,pattern==='1'?'2':'1')];
// Synthetic coverage variants: preserve the exact same expected body while
// exercising all four source orientations and the raw-map fallback.
if(mode==='multi-coverage')for(const [i,f] of fixtures.entries()){
 f.flip=i*64;
 const xor=(f.flip&64?7:0)|(f.flip&128?56:0);
 f.headPacked=Array.from({length:32},(_,j)=>f.drawOrder[(2*j)^xor]|f.drawOrder[(2*j+1)^xor]<<4);
 if(i===0)f.compactMap=[255,...f.map.flatMap(v=>[v&255,v>>8])];
}
if(mode==='roster'){
 const table=new Array(60*20).fill(255);
 const start=16+Number(batch)*4;
 table[31*20+7]=start;table[2*20+9]=start+1;
 table[31*20+12]=start+2;table[2*20+13]=start+3;
 for(const f of fixtures){
  const variants={};
  for(let style=16;style<32;style++){
   const x=fixture('82'+f.descriptor.toString(16).toUpperCase(),f.actor,f.nativeBank,f.nativePointer,f.stage,style);
   variants[style]={headPacked:x.headPacked,drawOrder:x.drawOrder,expected:x.expected,pattern:x.pattern};
  }
  f.variants=variants;
 }
 process.stdout.write(JSON.stringify({fixtures,table}));
}else process.stdout.write(JSON.stringify(fixtures));
