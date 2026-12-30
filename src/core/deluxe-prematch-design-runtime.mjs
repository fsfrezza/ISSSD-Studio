import {effectiveDesign,DESIGN_SCREENS} from './deluxe-screen-designs.mjs';
import {designModel,renderDesign} from './deluxe-menu-design-renderer.mjs';
import {preMatchCard,drawPreMatchMarker} from './deluxe-match-screen-designs.mjs';
import {encodeGradeFrame,rasterCanvas,makeArtwork} from './deluxe-grade-scene.mjs';
import {crispTextContext} from './deluxe-crisp-text.mjs';
import {matchHudArtwork} from './deluxe-selection-runtime.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
export const PREMATCH_SCENE={id:'07',owner:8,bank:0xa4,entry:0xbe2e,fadeCall:0xbe35,fadeEntry:0x858687,fadeTask:0x86d7,tasks:[0xbe3a,0xbe46],offset:416,nativeNavigation:true};
export const PREMATCH_KNOCKOUT_OFFSET=1121,PREMATCH_HALFTIME_OFFSET=1242;
const contexts=p=>[{count:10},...(p.changes.championshipPots?[{count:11,knockout:true}]:[]),{count:8,halftime:true}];
export const PREMATCH_MARKER_TILE=327,TEAM_HEADER_FIRST=328,TEAM_HEADER_TILES=28,TEAM_HEADER_BYTES=TEAM_HEADER_TILES*32;
export const TEAM_HEADER_REGIONS=[{x:8,y:40,w:112,h:16},{x:136,y:40,w:112,h:16}];
const word=(b,i)=>b[i]|b[i+1]<<8,put=(b,i,v)=>{b[i]=v&255;b[i+1]=v>>8;};
const rgb555=(r,g,b)=>Math.round(r*31/255)|(Math.round(g*31/255)<<5)|(Math.round(b*31/255)<<10),hex555=s=>rgb555(...[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
const dist=(a,b)=>[0,5,10].reduce((s,k)=>s+((a>>k&31)-(b>>k&31))**2,0);
export const preMatchSceneActive=c=>DESIGN_SCREENS['07'].layouts.includes(effectiveDesign(c,'07').layout);
export function preMatchFrameIndex(primary,secondary,knockout=false,halftime=false){
 const count=halftime?8:knockout?11:10;
 if(![primary,secondary].every(n=>Number.isInteger(n)&&n>=0&&n<count))throw Error('Cursor de pré-partida inválido.');
 return (halftime?PREMATCH_HALFTIME_OFFSET:knockout?PREMATCH_KNOCKOUT_OFFSET:PREMATCH_SCENE.offset)+primary*count+secondary;
}
function draw(project,selected,sim,design,createCanvas,art){
 const ctx=createCanvas?crispTextContext(createCanvas(256,224).getContext('2d'),createCanvas):rasterCanvas(),model=designModel('07',project,selected,'league',sim);
 if(art)model.teamImages=art;renderDesign(ctx,'07',model,design);return ctx.getImageData(0,0,256,224).data;
}
function tile(rgba,x,y,palette){
 const bytes=new Uint8Array(32);for(let yy=0;yy<8;yy++)for(let xx=0;xx<8;xx++){
  const i=((y+yy)*256+x+xx)*4,c=rgb555(...rgba.subarray(i,i+3));let k=1,err=Infinity;
  for(let n=1;n<palette.length;n++){const d=dist(c,palette[n]);if(d<err){err=d;k=n;}}
  for(let bit=0;bit<4;bit++)if(k&(1<<bit))bytes[(bit>>1)*16+yy*2+(bit&1)]|=128>>xx;
 }return bytes;
}
export function compilePreMatchHeaders(base,project,{canvasFactory}={}){
 const d=effectiveDesign(project.changes,'07'),count=project.changes.structure?.teams?.length??DELUXE_TEAMS.length,fixed=[...new Set(['background','header','panel','border','title','text','shadow'].map(k=>hex555(d.palette[k])))];
 return TEAM_HEADER_REGIONS.map((r,side)=>Array.from({length:count},(_,slot)=>{
  const art=matchHudArtwork(base,project,slot,'flag'),teamImages=side?[null,makeArtwork(art,canvasFactory)]:[makeArtwork(art,canvasFactory),null],rgba=draw(project,0,{homeTeam:slot,awayTeam:slot},d,canvasFactory,teamImages);
  const used=new Map();for(const index of art.pixels)if(index){const c=art.colors[index];used.set(c,(used.get(c)??0)+1);}
  const colors=[...fixed,...[...used].sort((a,b)=>b[1]-a[1]).map(([c])=>c).filter(c=>!fixed.includes(c))].slice(0,15),palette=[fixed[0],...colors];while(palette.length<16)palette.push(fixed[0]);
  const out=new Uint8Array(TEAM_HEADER_BYTES+32);
  for(let y=0;y<r.h/8;y++)for(let x=0;x<r.w/8;x++)out.set(tile(rgba,r.x+x*8,r.y+y*8,palette),(y*r.w/8+x)*32);
  palette.forEach((v,i)=>put(out,TEAM_HEADER_BYTES+i*2,v));return out;
 }));
}
export function preMatchRawFrames(project,{canvasFactory}={}){
 const design=effectiveDesign(project.changes,'07'),result=[];
 for(const {count,knockout,halftime} of contexts(project))for(let selected=0;selected<count;selected++){
  const rgba=draw(project,selected,{homeTeam:-1,awayTeam:-1,knockout,halftime},design,canvasFactory),back=design.palette.panel.match(/\w\w/g).map(s=>parseInt(s,16));
  for(const r of TEAM_HEADER_REGIONS)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)rgba.set([...back,255],(y*256+x)*4);
  result.push(encodeGradeFrame({rgba,sources:[],design}));
 }return result;
}
export function preMatchVariants(frames,project){
 const design=effectiveDesign(project.changes,'07'),result=[];let frameIndex=0;
 for(const {count,knockout,halftime} of contexts(project))for(let selected=0;selected<count;selected++){
  const f=frames[frameIndex++],index=PREMATCH_MARKER_TILE;if(f.count>index)throw Error('Menu pré-partida: composição principal excede '+index+' tiles.');
  const ctx=rasterCanvas();drawPreMatchMarker(ctx,0,0,design.palette);const pixels=ctx.getImageData().data,pal=Array.from({length:16},(_,i)=>word(f.palette,i*2));
  const bytes=new Uint8Array((index+1)*32);bytes.set(f.bytes);bytes.set(tile(pixels,0,0,pal),index*32);
  const map=f.map.slice();
  for(const [side,r] of TEAM_HEADER_REGIONS.entries())for(let y=0;y<r.h/8;y++)for(let x=0;x<r.w/8;x++)put(map,(((r.y/8+y)*32+r.x/8+x)*2),TEAM_HEADER_FIRST+side*TEAM_HEADER_TILES+y*r.w/8+x|((side+1)<<10));
  for(let secondary=0;secondary<count;secondary++){
   const {markerX,markerY}=preMatchCard(design.layout,secondary,knockout);
   result[preMatchFrameIndex(selected,secondary,knockout,halftime)]={map,bytes,palette:f.palette,count:index+1,patchCell:markerY/8*32+markerX/8};
  }
 }return result;
}
