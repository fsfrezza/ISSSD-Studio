import {CONDITION_ATLAS_COLORS,CONDITION_ATLAS_RUNS} from './deluxe-condition-atlas-data.mjs';
const rgb555=c=>Math.round(c[0]*31/255)|(Math.round(c[1]*31/255)<<5)|(Math.round(c[2]*31/255)<<10);
const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)).concat(255);
const word=n=>[n&255,n>>8&255];
export const CONDITION_FACE_TILES=6;
export const CONDITION_PHASES=12;
export const CONDITION_FACE_GROUPS=3;
export function decodeConditionAtlas(){
 const bytes=Uint8Array.from(atob(CONDITION_ATLAS_RUNS),c=>c.charCodeAt(0)),pixels=new Uint8Array(96*240);let p=0;
 for(let i=0;i<bytes.length;i+=2){pixels.fill(bytes[i+1],p,p+bytes[i]);p+=bytes[i];}
 if(p!==pixels.length)throw Error('Atlas de condições inválido.');
 return pixels;
}
// Six 16×20 original faces, each with a shared normal and selected variant.
// 16×24 VRAM cells preserve native pixels and leave room for the outline.
export function compileHandicapFaces(p){
 const atlas=decodeConditionAtlas(),palettes=[],phases=[];
 const ui=[p.panel,p.accent].map(x=>rgb555(hex(x)));
 for(let group=0;group<3;group++){
  const colors=new Set(ui);
  for(let i=group*2;i<group*2+2;i++)for(let y=0;y<240;y++)for(let x=i*16;x<i*16+16;x++){const c=atlas[y*96+x];if(c)colors.add(rgb555(CONDITION_ATLAS_COLORS[c]));}
  if(colors.size>15)throw Error('Carinhas: paleta excede 15 cores.');const palette=[ui[0],...colors];while(palette.length<16)palette.push(ui[0]);palettes.push(palette);
 }
 for(let phase=0;phase<CONDITION_PHASES;phase++){
  const bytes=new Uint8Array(2*6*CONDITION_FACE_TILES*32);
  for(let selected=0;selected<2;selected++)for(let face=0;face<6;face++){
   const pal=palettes[face>>1],start=(selected*6+face)*CONDITION_FACE_TILES*32;
   for(let y=0;y<24;y++)for(let x=0;x<16;x++){
    const idx=y<20?atlas[(phase*20+y)*96+face*16+x]:0;
    const outline=selected&&(x===0||x===15||y===0||y===19)&&y<20;
    const color=outline?ui[1]:idx?rgb555(CONDITION_ATLAS_COLORS[idx]):ui[0],v=pal.indexOf(color,1);
    const tile=(y>>3)*2+(x>>3),at=start+tile*32;
    for(let bit=0;bit<4;bit++)if(v&(1<<bit))bytes[at+(bit>>1)*16+(y&7)*2+(bit&1)]|=128>>(x&7);
   }
  }
  phases.push(bytes);
 }
 return {palettes:palettes.map(p=>Uint8Array.from(p.flatMap(word))),phases};
}
export function handicapConditionMap(home,away,firstTile){
 if(![home,away].every(x=>Number.isInteger(x)&&x>=0&&x<6))throw Error('Condição inválida.');
 const maps=[];
 for(let side=0;side<2;side++){
  const b=new Uint8Array(12*3*2);
  for(let position=0;position<6;position++){
   const face=side?5-position:position,selected=face===(side?away:home),base=firstTile+(face+(selected?6:0))*6,pal=3+(face>>1);
   for(let y=0;y<3;y++)for(let x=0;x<2;x++)b.set(word((pal<<10)|base+y*2+x),(y*12+position*2+x)*2);
  }
  maps.push(b);
 }
 return maps;
}

// Both outlined and normal variants occupy adjacent slots per face, so an
// animation DMA updates the two variants together. The top row is blank.
export const COMPACT_FACE_SLOTS=73;
export function compactHandicapFaceFrames(p){
 const f=compileHandicapFaces(p),blank=new Uint8Array(32);
 for(let y=0;y<8;y++)blank[y*2]=255;
 return {...f,phases:f.phases.map(b=>{const out=new Uint8Array(b.length);for(let i=0;i<6;i++){out.set(b.slice(i*192,(i+1)*192),i*384);out.set(b.slice((6+i)*192,(7+i)*192),i*384+192);}return out;}),markers:blank};
}
export function compactHandicapConditionMap(selected,side,firstTile){
 if(!Number.isInteger(selected)||selected<0||selected>=6)throw Error('Condição inválida.');
 const b=new Uint8Array(12*4*2);
 for(let position=0;position<6;position++){
  const face=side?5-position:position,pal=3+(face>>1);
  for(let x=0;x<2;x++)b.set(word((pal<<10)|firstTile+72),(position*2+x)*2);
  for(let y=0;y<3;y++)for(let x=0;x<2;x++)b.set(word((pal<<10)|firstTile+face*12+(face===selected?6:0)+y*2+x),((y+1)*12+position*2+x)*2);
 }
 return b;
}
