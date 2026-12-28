import {effectiveDesign,DESIGN_SCREENS} from './deluxe-screen-designs.mjs';
import {designModel,renderDesign} from './deluxe-menu-design-renderer.mjs';
import {encodeGradeFrame,rasterCanvas,GRADE_TILE_SLOTS} from './deluxe-grade-scene.mjs';
import {crispTextContext} from './deluxe-crisp-text.mjs';
import {compilePreMatchHeaders,TEAM_HEADER_BYTES,TEAM_HEADER_REGIONS} from './deluxe-prematch-design-runtime.mjs';
import {extractSceneRegion} from './deluxe-announcement-composition.mjs';
import {compactHandicapFaceFrames,compactHandicapConditionMap,COMPACT_FACE_SLOTS} from './deluxe-handicap-faces.mjs';
export const HANDICAP_SCENE={id:'06',owner:10,bank:0x86,entry:0xc7dc,fadeCall:0xc838,tasks:[0xc83d],offset:517,nativeNavigation:true};
export const handicapSceneActive=c=>DESIGN_SCREENS['06'].layouts.includes(effectiveDesign(c,'06').layout);
const word=n=>[n&255,n>>8&255];
export function compileHandicapComposition(base,project,{canvasFactory}={}){
 const d=effectiveDesign(project.changes,'06'),headerProject={...project,changes:{...project.changes,screenDesigns:{...project.changes.screenDesigns,'07':{...project.changes.screenDesigns?.['06'],layout:'duas-colunas'}}}},headers=compilePreMatchHeaders(base,headerProject,{canvasFactory});
 const draw=(sim={},selected=0)=>{
  const ctx=canvasFactory?crispTextContext(canvasFactory(256,224).getContext('2d'),canvasFactory):rasterCanvas();
  renderDesign(ctx,'06',designModel('06',project,selected,'league',{homeTeam:-1,awayTeam:-1,secondaryCursor:0,...sim}),d);
  return encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design:d});
 };
 const reg=(key,x,y,w,h)=>({key,x,y,w,h});
 const regions=[...TEAM_HEADER_REGIONS.map((r,i)=>({...r,key:i?'awayTeam':'homeTeam'})),reg('control',8,56,240,8),reg('focus0',104,64,48,32),
  reg('homeCondition',8,64,96,32),reg('awayCondition',152,64,96,32),reg('homeCount',8,96,72,32),reg('awayCount',176,96,72,32),reg('homeKeeper',8,128,72,32),reg('awayKeeper',176,128,72,32)];
 const staticRegion=extractSceneRegion(draw(),reg('static',0,0,256,224),regions);
 const faces=compactHandicapFaceFrames(d.palette);let next=staticRegion.count;
 // All animation frames occupy the same 38 VRAM slots. Their map is
 // independently selected by each side's condition value.
 const pool=Array.from({length:staticRegion.count},(_,i)=>staticRegion.bytes.slice(i*32,i*32+32));
 const staticTiles=new Map();
 const reverse=Array.from({length:256},(_,n)=>Number.parseInt(n.toString(2).padStart(8,'0').split('').reverse().join(''),2));
 const keyOf=t=>Array.from(t).join(',');
 const register=(t,i)=>{for(const flip of [0,0x4000,0x8000,0xc000]){
  const f=Uint8Array.from({length:32},(_,k)=>{const row=(k&15)>>1,j=(k&16)|((flip&0x8000?7-row:row)<<1)|(k&1);return flip&0x4000?reverse[t[j]]:t[j];});
  const key=keyOf(f);if(!staticTiles.has(key))staticTiles.set(key,i|flip);
 }};
 pool.forEach(register);
 const freezeRegion=v=>{
  const refs=Array.from({length:v.count},(_,i)=>{
   const tile=v.bytes.slice(i*32,i*32+32),key=keyOf(tile);
   if(!staticTiles.has(key)){register(tile,pool.length);pool.push(tile);}
   return staticTiles.get(key);
  });
  const map=v.map.slice();for(let i=0;i<map.length;i+=2){const n=map[i]|map[i+1]<<8;map.set(word((n&0xfc00)^refs[n&1023]),i);}
  return {...v,map,bytes:new Uint8Array(32),count:0};
 };
 faces.palettes.forEach((p,i)=>staticRegion.palette.set(p,(i+3)*32));
 const groups=regions.map((r,i)=>{
  let variants,offset=0,slots;
  if(i<2){variants=headers[i].map(h=>{const map=new Uint8Array(r.w/8*r.h/8*2),tiles=[],ids=new Map();for(let k=0;k<map.length/2;k++){const tile=h.slice(k*32,k*32+32),key=Array.from(tile).join(',');if(!ids.has(key)){ids.set(key,tiles.length);tiles.push(tile);}map.set(word(ids.get(key)|((i+1)<<10)),k*2);}const bytes=new Uint8Array(tiles.length*32);tiles.forEach((t,k)=>bytes.set(t,k*32));return {map,bytes,count:tiles.length,palette:h.slice(-32)};});}
  else if(i===4||i===5){variants=Array.from({length:6},(_,v)=>({map:compactHandicapConditionMap(v,i-4,0),bytes:new Uint8Array(32),count:0,palette:staticRegion.palette}));offset=0;slots=0;}
  else {
   const n=i===2?2:i===3?2:10;
   variants=Array.from({length:n},(_,v)=>{
    if(i===2)return extractSceneRegion(draw({swap:v}),r);
    if(i===3)return extractSceneRegion(draw({secondaryCursor:v?0:1},v?0:1),r);
    const side=r.key.startsWith('home'),row=r.key.endsWith('Count')?1:2,focus=v>=5?row:0;
    return extractSceneRegion(draw({[r.key]:v%5,secondaryCursor:side?0:focus},side?focus:0),r);
   });
  }
  if(i>=2&&i!==4&&i!==5){variants=variants.map(freezeRegion);slots=0;}
  if(slots===undefined){slots=Math.max(...variants.map(v=>v.count));}
  return {...r,offset,slots,variants,absoluteMap:i>=2};
 });
 staticRegion.bytes=new Uint8Array(pool.length*32);pool.forEach((t,i)=>staticRegion.bytes.set(t,i*32));staticRegion.count=pool.length;
 const faceOffset=pool.length;next=faceOffset+COMPACT_FACE_SLOTS;
 for(const [i,g]of groups.entries()){if(i<2){g.offset=next;next+=g.slots;}else if(i===4||i===5)g.variants.forEach((v,j)=>v.map=compactHandicapConditionMap(j,i-4,faceOffset));}
 if(next>GRADE_TILE_SLOTS.length)throw Error('Handicap: composição excede '+GRADE_TILE_SLOTS.length+' tiles ('+next+').');
 return {staticRegion,groups,faceOffset,faces,tileCount:next,design:d};
}
