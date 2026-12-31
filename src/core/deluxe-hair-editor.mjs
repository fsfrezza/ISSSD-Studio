// Shared hairstyle graphics. Every entry is one real 8x8 animation tile.
// The 4-bit hairstyle selector remains unchanged; there are no draft IDs.
import {decodeNativeHairTile} from './player-appearance.mjs';
export function validateDeluxeHairEdits(edits){
 if(edits===undefined)return;
 if(!edits||typeof edits!=='object'||Array.isArray(edits))throw Error('Desenhos de cabelo inválidos.');
 for(const [key,pixels] of Object.entries(edits)){
  if(!/^(?:[1-9]|1[0-5]):(?:[0-9]|1[0-9]|2[0-3])$/.test(key)||!Array.isArray(pixels)||pixels.length!==64||pixels.some(v=>!Number.isInteger(v)||v<0||v>15))throw Error('Quadro de cabelo inválido: '+key);
 }
}
export function hairFrame(base,edits,style,frame){
 const key=style+':'+frame;
 const pixels=edits?.[key]??decodeNativeHairTile(base,style,frame);
 if(!pixels)throw Error('Careca não usa sobreposição de cabelo.');
 return Array.from(pixels);
}
export function setDeluxeHairFrame(base,edits,style,frame,pixels){
 const key=style+':'+frame,next={...edits,[key]:Array.from(pixels)};
 validateDeluxeHairEdits(next);
 if(next[key].every((v,i)=>v===decodeNativeHairTile(base,style,frame)[i]))delete next[key];
 return next;
}
