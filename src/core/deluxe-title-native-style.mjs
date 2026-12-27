import {prepareTitleComposer} from './deluxe-title-composer.mjs';
// Native colour and credit styling for the current title layout. No alternate
// animation/timing is claimed here: the original title scripts remain in use.
import {titlePresentation,titlePresentationPalette} from './deluxe-title-presentation.mjs';

const bgr15=hex=>[1,3,5].reduce((v,at,i)=>v|(Math.round(parseInt(hex.slice(at,at+2),16)*31/255)<<(5*i)),0);
const readPalette=(base,at)=>Array.from({length:16},(_,i)=>base[at+i*2]|base[at+i*2+1]<<8);
export function nativeTitleStyle(base,changes){
 const d=titlePresentation(changes);
 if(d.layout!=='current'||d.font!=='native'||d.size!==100)return null;
 const explicit=d.theme!=='original'||Object.hasOwn(d.colors,'text'),background=d.theme!=='original'||Object.hasOwn(d.colors,'background');
 const p=titlePresentationPalette(changes,d);
 if(!explicit&&!background&&!d.shadow)return null;
 const old=changes.titleScreen?.palettes??{},palettes={...old};
 if(background){const stripe=(old.stripe??readPalette(base,0x4c292)).slice();stripe[0]=bgr15(p.background);palettes.stripe=stripe;}
 if(explicit||d.shadow){
  const text=(old.text??readPalette(base,0x4c2d6)).slice();
  // Indices one and two are unused in the reserved PRESS START glyphs.
  if(explicit)text[1]=bgr15(p.text);
  if(d.shadow)text[2]=bgr15(p.shadow);
  palettes.text=text;
 }
 return {palettes,creditStyle:{foreground:explicit,shadow:d.shadow}};
}
export function nativeTitleCompositionSettings(base,changes){
 const style=nativeTitleStyle(base,changes);
 return style?{...changes.titleScreen,palettes:style.palettes}:changes.titleScreen;
}
export function nativeTitleCreditStyle(base,changes){return nativeTitleStyle(base,changes)?.creditStyle;}

// Conversion uses the intended background for edge smoothing, without
// overwriting the separate native palette fields in the project.
export function prepareCurrentTitleComposition(base,changes,composer){
 const original=changes.titleScreen?.palettes;
 const next=prepareTitleComposer(base,nativeTitleCompositionSettings(base,changes),composer);
 if(original===undefined)delete next.palettes;else next.palettes=structuredClone(original);
 return next;
}
