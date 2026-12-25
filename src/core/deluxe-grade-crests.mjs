// Grade-only 64 × 64 artwork; the editable 128 × 128 PNGs live in deluxe-editor/assets/crests-128.
import d0 from './deluxe-grade-crests-data-0.mjs';
import d1 from './deluxe-grade-crests-data-1.mjs';
import d2 from './deluxe-grade-crests-data-2.mjs';
import d3 from './deluxe-grade-crests-data-3.mjs';
import d4 from './deluxe-grade-crests-data-4.mjs';
import d5 from './deluxe-grade-crests-data-5.mjs';
const records=[...d0,...d1,...d2,...d3,...d4,...d5];
export const gradeCrestMasterName=id=>records[id]?.[0]??null;
export const gradeCrestTeamName=id=>records[id]?.[1]??null;
export function deluxeGradeCrest(id){
 const encoded=records[id]?.[2];if(!encoded)return null;
 const data=atob(encoded),colors=Array.from({length:16},(_,i)=>data.charCodeAt(i*2)|data.charCodeAt(i*2+1)<<8),pixels=[];
 for(let i=32;i<data.length;i++){const pair=data.charCodeAt(i);pixels.push(pair&15,pair>>4);}
 return {width:64,height:64,colors,pixels};
}
