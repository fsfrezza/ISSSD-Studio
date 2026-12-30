import {effectiveDesign,DESIGN_SCREENS} from './deluxe-screen-designs.mjs';
import {renderDesign,designModel} from './deluxe-menu-design-renderer.mjs';
import {encodeGradeFrame,rasterCanvas,GRADE_TILE_SLOTS} from './deluxe-grade-scene.mjs';
import {crispTextContext} from './deluxe-crisp-text.mjs';
import {readDeluxeStadiumData} from './deluxe-stadium-data.mjs';
export const STADIUM_SCENE={id:'08',owner:7,bank:0xa4,entry:0x9eb7,fadeCall:0x9eca,tasks:[0x9ecf],offset:128,nativeNavigation:true};
export const STADIUM_MAP_SPLIT=18*32*2;
const totalSlots=GRADE_TILE_SLOTS.length,slotIndex=new Map(GRADE_TILE_SLOTS.map((v,i)=>[v,i]));
const word=(b,i)=>b[i]|b[i+1]<<8,put=(b,i,v)=>{b[i]=v&255;b[i+1]=v>>8;};
export const stadiumSceneActive=c=>DESIGN_SCREENS['08'].layouts.includes(effectiveDesign(c,'08').layout);
export function stadiumFrameIndex(stadium,weather,hour,focus){
 for(const [v,n] of [[stadium,8],[weather,3],[hour,4],[focus,3]])if(!Number.isInteger(v)||v<0||v>=n)throw Error('Estado de estádio inválido.');
 return STADIUM_SCENE.offset+stadium*36+focus*12+weather*4+hour;
}
function region(f,begin,end){
 const ids=new Map(),map=f.tilemap.slice(begin,end),tiles=[];
 for(let i=0;i<map.length;i+=2){const v=word(map,i),old=slotIndex.get(v&1023);
  if(old===undefined||old>=f.count)throw Error('Estádio: referência de tile inválida.');
  if(!ids.has(old)){ids.set(old,tiles.length);tiles.push(f.blocks[old>>6].slice((old&63)*32,(old&63)*32+32));}
  put(map,i,(v&0xfc00)|ids.get(old));
 }
 const bytes=new Uint8Array(tiles.length*32);tiles.forEach((t,i)=>bytes.set(t,i*32));return {map,bytes,count:tiles.length,palette:f.palette};
}
function imageFor(data,createCanvas){
 if(!createCanvas)return {width:data.imageWidth,height:data.imageHeight,rgba:data.rgba};
 const canvas=createCanvas(data.imageWidth,data.imageHeight),ctx=canvas.getContext('2d'),img=ctx.createImageData(canvas.width,canvas.height);
 img.data.set(data.rgba);ctx.putImageData(img,0,0);return canvas;
}
export function stadiumDesignFrames(base,project,options={}){
 if(!stadiumSceneActive(project.changes))return [];
 const createCanvas=options.canvasFactory,design=effectiveDesign(project.changes,'08'),data=Array.from({length:8},(_,i)=>readDeluxeStadiumData(base,i));
 const rgb=[...new Set(Array.from({length:data[0].rgba.length/4},(_,i)=>Array.from(data[0].rgba.slice(i*4,i*4+3)).map(v=>v.toString(16).padStart(2,'0')).join('')))];if(rgb.length>4)throw Error('Estádio: paleta do campo incompatível.');
 const d={...design,palette:{...design.palette,...Object.fromEntries(rgb.map((c,i)=>[['gk','df','mf','fw'][i],'#'+c]))}};
 const render=(stadium,weather,hour,focus,upper)=>{
  const ctx=createCanvas?crispTextContext(createCanvas(256,224).getContext('2d'),createCanvas):rasterCanvas(),model=designModel('08',project,hour,'league',{stadium,weather,focus});
  model.stadiumImage=imageFor(data[stadium],createCanvas);renderDesign(ctx,'08',model,d);
  const rgba=ctx.getImageData(0,0,256,224).data,split=STADIUM_MAP_SPLIT/2/32*8*256*4,start=upper?split:0,end=upper?rgba.length:split,back=design.palette.background.match(/\w\w/g).map(c=>parseInt(c,16));
  for(let i=start;i<end;i+=4)rgba.set([...back,255],i);return encodeGradeFrame({rgba,sources:[],design:d});
 };
 const tops=[],bottoms=[],result=[];
 for(let stadium=0;stadium<8;stadium++)tops[stadium]=[0,1].map(focus=>region(render(stadium,0,0,focus,true),0,STADIUM_MAP_SPLIT));
 for(let focus=0;focus<3;focus++)for(let weather=0;weather<3;weather++)for(let hour=0;hour<4;hour++)bottoms[focus*12+weather*4+hour]=region(render(0,weather,hour,focus,false),STADIUM_MAP_SPLIT,1792);
 const minimumUpper=Math.max(...tops.flat().map(f=>f.count)),lowerSlots=Math.max(...bottoms.map(f=>f.count));
 // Align the independent stadium and controls regions to a tile-reference
 // block whenever the VRAM budget permits. No mixed-state blocks are needed.
 const alignedUpper=Math.ceil(minimumUpper/32)*32;
 const upperSlots=alignedUpper+lowerSlots<=totalSlots?alignedUpper:minimumUpper;
 if(upperSlots+lowerSlots>totalSlots)throw Error('Estádio: composição de '+(upperSlots+lowerSlots)+' tiles excede o limite de '+totalSlots+'.');
 for(const f of bottoms)for(let i=0;i<f.map.length;i+=2){const v=word(f.map,i);put(f.map,i,(v&0xfc00)|((v&1023)+upperSlots));}
 for(let stadium=0;stadium<8;stadium++)for(let focus=0;focus<3;focus++)for(let weather=0;weather<3;weather++)for(let hour=0;hour<4;hour++){
  const top=tops[stadium][focus===0?0:1],lower=bottoms[focus*12+weather*4+hour],map=new Uint8Array(1792),bytes=new Uint8Array((upperSlots+lower.count)*32);
  map.set(top.map);map.set(lower.map,STADIUM_MAP_SPLIT);bytes.set(top.bytes);bytes.set(lower.bytes,upperSlots*32);
  result[stadiumFrameIndex(stadium,weather,hour,focus)]={map,bytes,palette:top.palette,count:upperSlots+lower.count};
 }return result;
}
