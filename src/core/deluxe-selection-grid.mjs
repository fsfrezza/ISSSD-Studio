import {DELUXE_COMPACT_FONT as FONT} from './deluxe-compact-font.mjs';
import {encodeCrest4bpp} from './deluxe-crest-4bpp.mjs';
import {selectionGridCrest,usesFlagAboveCrest,selectionGradeArtwork} from './deluxe-selection-runtime.mjs';
import {deluxeGroupView,deluxeTeamIdentity} from './deluxe-team-identity.mjs';
import {deluxeTeamFlag} from './deluxe-team-preview.mjs';

// Native flags in the header use indices 12–15 from the grid palettes.
// OBJ palette 1 also draws the 2P marker during the red selection screen.
const shared=[[1,2,3,4,5,6],[1,2,3,4,5,6,9,11],[],[],[],[]];
export const GRID_OBJ_PALETTES=[0,1,2,3,4,7];
const EMPTY=0xffff;
const distance=(a,b)=>[0,5,10].reduce((sum,shift)=>sum+(((a>>shift)&31)-((b>>shift)&31))**2,0);

export function normalizeSelectionCrest(crest){
 let left=crest.width,top=crest.height,right=-1,bottom=-1;
 for(let y=0;y<crest.height;y++)for(let x=0;x<crest.width;x++){
  if(!crest.pixels[y*crest.width+x])continue;
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 if(right<left)return crest;
 const sourceWidth=right-left+1,sourceHeight=bottom-top+1;
 const height=26,width=Math.min(26,Math.max(1,Math.round(height*sourceWidth/sourceHeight)));
 const offsetX=(32-width)>>1,offsetY=(32-height)>>1,pixels=Array(1024).fill(0);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sourceX=left+Math.floor((x+0.5)*sourceWidth/width);
  const sourceY=top+Math.floor((y+0.5)*sourceHeight/height);
  pixels[(offsetY+y)*32+offsetX+x]=crest.pixels[sourceY*crest.width+sourceX];
 }
 return {...crest,width:32,height:32,pixels};
}

// 32×32 selection sprite with space reserved for a legible three-letter label.
export function labelledSelectionArtwork(source,abbreviation){
 const colors=[...source.colors],white=colors.indexOf(0x7fff,1);
 const labelIndex=white<0?colors.push(0x7fff)-1:white;
 const pixels=Array(1024).fill(0);
 let l=source.width,r=-1,t=source.height,b=-1;
 for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(source.pixels[y*source.width+x]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 if(r>=l){const sw=r-l+1,sh=b-t+1,ratio=Math.min(24/sw,20/sh),w=Math.max(1,Math.round(sw*ratio)),h=Math.max(1,Math.round(sh*ratio));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)pixels[(1+((20-h)>>1)+y)*32+((32-w)>>1)+x]=source.pixels[(t+Math.floor((y+.5)*sh/h))*source.width+l+Math.floor((x+.5)*sw/w)];
 }
 const glyphs=[...abbreviation].map(c=>FONT[c]??FONT.X),width=glyphs.reduce((n,g)=>n+g[0].length,0)+glyphs.length-1;
 let x=(32-width)>>1;
 for(const glyph of glyphs){for(let y=0;y<7;y++)for(let dx=0;dx<glyph[y].length;dx++)if(glyph[y][dx]==='1')pixels[(24+y)*32+x+dx]=labelIndex;x+=glyph[0].length+1;}
 return {width:32,height:32,pixels,colors,labelIndex};
}

function gridRecord(crest,position){
 const palette=Array(16).fill(EMPTY);
 const slots=Array.from({length:position===5?15:11},(_,i)=>i+1).filter(i=>!shared[position].includes(i));
 const counts=Array(crest.colors.length).fill(0);
 for(const index of crest.pixels)counts[index]++;
 const used=counts.map((count,index)=>({count,index})).filter(({count,index})=>count&&index);
 used.sort((a,b)=>(b.index===crest.labelIndex)-(a.index===crest.labelIndex)||b.count-a.count||a.index-b.index);
 const indices=Array(crest.colors.length).fill(0);
 const available=used.slice(0,slots.length);
 for(const [i,{index}] of available.entries()){
  const slot=slots[i];
  palette[slot]=crest.colors[index];
  indices[index]=slot;
 }
 for(const {index} of used.slice(slots.length)){
  indices[index]=slots.slice(0,available.length).reduce((best,slot)=>
   distance(crest.colors[index],palette[slot])<distance(crest.colors[index],palette[best])?slot:best,slots[0]);
 }
 const {tiles}=encodeCrest4bpp({...crest,colors:palette.map(color=>color===EMPTY?0:color),pixels:crest.pixels.map(index=>indices[index])});
 return {tiles,palette};
}

function nativeFlag(base,project,slot,position){
 const flag=deluxeTeamFlag(base,project,slot);
 const pixels=Array(1024).fill(0);
 for(let y=0;y<16;y++)for(let x=0;x<24;x++)pixels[(y+8)*32+x+4]=flag.pixels[y*24+x];
 const {tiles}=encodeCrest4bpp({width:32,height:32,pixels,colors:flag.colors});
 const palette=Array(16).fill(EMPTY);
 if(position===5)for(let i=12;i<16;i++)palette[i]=flag.colors[i];
 return {tiles,palette};
}

export function selectionGridRecords(base,project){
 const {changes}=project,count=changes.structure?.teams.length??36,grade=changes.selectionLayoutApplied?.gridLabels===true;
 const artworks=Array.from({length:count},(_,slot)=>{
  const {plusId}=deluxeTeamIdentity(slot,changes.structure);
  return grade?selectionGradeArtwork(base,project,slot):selectionGridCrest(changes,plusId,changes.selectionLayoutApplied);
 });
 if(!artworks.some(Boolean))return [];
 const records=artworks.map(()=>Array(6));
 for(const {teams} of deluxeGroupView(base,project)){
  teams.forEach(({projectSlot:slot,abbreviation},position)=>{
   if(records[slot][position])return;
   const crest=artworks[slot];
   records[slot][position]=grade?gridRecord(labelledSelectionArtwork(crest,abbreviation),position):crest?gridRecord(usesFlagAboveCrest(changes.selectionLayoutApplied)?normalizeSelectionCrest(crest):crest,position):nativeFlag(base,project,slot,position);
  });
 }
 return records;
}
