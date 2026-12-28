// Composable native-resolution announcement regions. Each independent field
// has its own tile dictionary; never enumerate the Cartesian product of
// stadium, weather, referee, duration, hour and two team identities.
import {effectiveDesign,DESIGN_SCREENS} from './deluxe-screen-designs.mjs';
import {designModel,renderDesign} from './deluxe-menu-design-renderer.mjs';
import {encodeGradeFrame,rasterCanvas,GRADE_TILE_SLOTS} from './deluxe-grade-scene.mjs';
import {crispTextContext} from './deluxe-crisp-text.mjs';
import {readDeluxeStadiumData} from './deluxe-stadium-data.mjs';
import {compilePreMatchHeaders,TEAM_HEADER_BYTES} from './deluxe-prematch-design-runtime.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
export const ANNOUNCEMENT_SCENE={id:'09',owner:9,bank:0x86,entry:0xc3c4,fadeCall:0xc3e6,tasks:[0xc3eb],offset:516,nativeNavigation:true};
export const announcementSceneActive=c=>DESIGN_SCREENS['09'].layouts.includes(effectiveDesign(c,'09').layout);
const word=(b,i)=>b[i]|b[i+1]<<8,put=(b,i,v)=>{b[i]=v&255;b[i+1]=v>>8;};
const slotIndex=new Map(GRADE_TILE_SLOTS.map((v,i)=>[v,i]));
function image(data,createCanvas){
 if(!createCanvas)return {width:data.imageWidth,height:data.imageHeight,rgba:data.rgba};
 const c=createCanvas(data.imageWidth,data.imageHeight),ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);im.data.set(data.rgba);ctx.putImageData(im,0,0);return c;
}
export function announcementRegions(layout){
 const r=[{key:'homeTeam',x:8,y:40,w:112,h:16},{key:'awayTeam',x:136,y:40,w:112,h:16},{key:'stadium',x:8,y:64,w:240,h:72}];
 for(const [i,key] of ['weather','referee','duration','hour'].entries()){
  const two=layout==='ficha';
  r.push({key,x:two?8+(i%2)*120:8,y:two?136+Math.floor(i/2)*32:136+i*16,w:two?120:240,h:two?32:16});
 }
 r.push({key:'titleHour',x:8,y:8,w:240,h:24});return r;
}
// Re-key distinct source tiles into a local contiguous region. Each region
// is a complete, lossless tilemap in the shared display palette.
export function extractSceneRegion(frame,r,excluded=[]){
 const ids=new Map(),tiles=[],map=new Uint8Array(r.w/8*r.h/8*2);
 for(let yy=0;yy<r.h/8;yy++)for(let xx=0;xx<r.w/8;xx++){
  const x=r.x+xx*8,y=r.y+yy*8,skip=excluded.some(e=>x>=e.x&&x<e.x+e.w&&y>=e.y&&y<e.y+e.h);
  if(skip)continue;
  const v=word(frame.tilemap,(y/8*32+x/8)*2),old=slotIndex.get(v&1023);
  if(old===undefined||old>=frame.count)throw Error('Anúncio: tile inválido.');
  if(!ids.has(old)){ids.set(old,tiles.length);tiles.push(frame.blocks[old>>6].slice((old&63)*32,(old&63)*32+32));}
  put(map,(yy*r.w/8+xx)*2,(v&0xfc00)|ids.get(old));
 }
 const bytes=new Uint8Array(tiles.length*32);tiles.forEach((t,i)=>bytes.set(t,i*32));return {map,bytes,count:tiles.length,palette:frame.palette};
}
export function compileAnnouncementComposition(base,project,{canvasFactory}={}){
 const original=effectiveDesign(project.changes,'09'),data=Array.from({length:8},(_,i)=>readDeluxeStadiumData(base,i));
 const colors=[...new Set(Array.from({length:data[0].rgba.length/4},(_,i)=>Array.from(data[0].rgba.slice(i*4,i*4+3)).map(v=>v.toString(16).padStart(2,'0')).join('')))];if(colors.length>4)throw Error('Anúncio: paleta do campo incompatível.');
 const design={...original,palette:{...original.palette,...Object.fromEntries(colors.map((c,i)=>[['gk','df','mf','fw'][i],'#'+c]))}};
 const count=project.changes.structure?.teams?.length??DELUXE_TEAMS.length,regions=announcementRegions(design.layout);
 const headerProject={...project,changes:{...project.changes,screenDesigns:{...project.changes.screenDesigns,'07':{...project.changes.screenDesigns?.['09'],layout:'duas-colunas'}}}};
 const headers=compilePreMatchHeaders(base,headerProject,{canvasFactory});
 const draw=(sim={},hour=0)=>{
  const ctx=canvasFactory?crispTextContext(canvasFactory(256,224).getContext('2d'),canvasFactory):rasterCanvas(),m=designModel('09',project,hour,'league',{homeTeam:-1,awayTeam:-1,...sim});m.stadiumImage=image(data[m.stadium],canvasFactory);
  renderDesign(ctx,'09',m,design);return encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design});
 };
 const scene=draw(),staticRegion=extractSceneRegion(scene,{x:0,y:0,w:256,h:224},regions);let next=staticRegion.count;
 const groups=regions.map((r,i)=>{
  const n=i<2?count:({stadium:8,weather:3,referee:4,duration:4,hour:3,titleHour:3})[r.key];
  const variants=Array.from({length:n},(_,v)=>{
   if(i<2){const h=headers[i][v],map=new Uint8Array(r.w/8*r.h/8*2);for(let k=0;k<map.length/2;k++)put(map,k*2,k|((i+1)<<10));return {map,bytes:h.slice(0,TEAM_HEADER_BYTES),count:TEAM_HEADER_BYTES/32,palette:h.slice(-32)};}
   const isHour=r.key==='hour'||r.key==='titleHour';return extractSceneRegion(draw(isHour?{}:{[r.key]:v},isHour?v:0),r);
  });
  const slots=Math.max(...variants.map(v=>v.count)),offset=next;next+=slots;return {...r,slots,offset,variants};
 });
 return {staticRegion,groups,tileCount:next,design};
}
// Runtime and tests use identical composition, with one region selected for
// each independent game value. Palettes 1 and 2 are reserved for team flags.
export function composeAnnouncement(comp,state={}){
 const {staticRegion,groups,tileCount}=comp,map=staticRegion.map.slice(),bytes=new Uint8Array(tileCount*32),palette=staticRegion.palette.slice();
 bytes.set(staticRegion.bytes);
 for(const [i,g] of groups.entries()){
  const v=g.variants[state[g.key==='titleHour'?'hour':g.key]??0];if(!v)throw Error('Anúncio: estado fora do intervalo.');
  bytes.set(v.bytes,g.offset*32);if(i<2)palette.set(v.palette,(i+1)*32);
  for(let y=0;y<g.h/8;y++)for(let x=0;x<g.w/8;x++){
   const a=word(v.map,(y*g.w/8+x)*2),index=(g.y/8+y)*32+g.x/8+x;
   put(map,index*2,(a&0xfc00)|((a&1023)+g.offset));
  }
 }
 return {map,bytes,palette,count:tileCount};
}
