// Update the group screen's fixed heading after the original text task.
// Use the already loaded native glyph atlas and its BG3 tilemap; no new screen,
// tiles, state, or classification rules are introduced; optional BG palettes
// are applied only to the group scene.
import {compileCupGroupPalette,cupGroupVisualActive,compileCupPaletteWords,competitionNamePalette,cupTableLabels,cupHeadings} from './deluxe-cup-group-visual.mjs';
import {announcementTallTiles} from './deluxe-match-announcement-layout.mjs';
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255];
export const CUP_HEADER_CALL=0x85c33b;
export const CUP_HEADER_ORIGINAL=Object.freeze([0x22,0x29,0xc9,0x85]);
export const CUP_HEADER_WORKSPACE=0x1600;
export const CUP_HEADER_TITLE='COPA DO MUNDO';
export const cupGroupHeading=group=>{
 if(!Number.isInteger(group)||group<0||group>7)throw Error('Grupo inválido.');
 return 'GRUPO '+String.fromCharCode(65+group);
};
export function compileCupGroupHeader(base,codeCpu,changes={}){
 const code=[...CUP_HEADER_ORIGINAL,0x08,0xc2,0x30,0x48,0xda,
  0xaf,0x62,0x16,0x7e,0xc9,2,0,0xf0,4,0xfa,0x68,0x28,0x6b];
 const map=(x,y)=>0x7fe000+2*(32*y+x),tile=(c,half)=>0x2000|announcementTallTiles(base,c)[half];
 const store=(x,y,c,half)=>code.push(0xa9,...word(tile(c,half)),0x8f,...long(map(x,y)));
 const themed=cupGroupVisualActive(changes),headings=cupHeadings(changes);
 const centered=t=>t.padStart(t.length+Math.floor((13-t.length)/2),' ').padEnd(13,' ');
 // The old decorative competition logo occupies BG2 rows 1 and 2.
 // Custom styles replace it with the wide, centered native-font title.
 if(themed){
  code.push(0xa2,0,0,0xa9,0,0,0x9f,0x42,0xd0,0x7f,0x9f,0x82,0xd0,0x7f,0xe8,0xe8,0xe0,36,0,0xd0,0xf1);
  for(let half=0;half<2;half++)for(let x=0;x<13;x++)store(x+9,1+half,centered(headings.title)[x],half);
 }
 for(const [y,text] of [[6,centered(themed?headings.phase:headings.title)],[8,'   GRUPO A   ']]){
  for(let half=0;half<2;half++)for(let x=0;x<13;x++){
   if(y===8&&x===9)continue; // dynamic letter (column 11)
   store(x+2,y+half,text[x],half);
  }
 }
 // $165E is the native word-indexed group (0,2,...14). Use bounds
 // even if a caller somehow reaches the native screen before drawing.
 code.push(0xaf,0x5e,0x16,0x7e,0x29,0x0e,0,0xaa);
 const lookupOperands=[];
 for(let half=0;half<2;half++){
  lookupOperands.push(code.length+1);
  code.push(0xbf,0,0,0,0x8f,...long(map(11,8+half)));
 }
 // The native standings path uses a distinct W header tile; leave the
 // confrontation grid entirely untouched.
 const labels=Object.values(cupTableLabels(changes));
 const heading=[];
 for(let i=0;i<4;i++)for(let h=0;h<2;h++){
  for(const [x,c] of [[19+i*3,' '],[20+i*3,labels[i]]])heading.push(0xa9,...word(tile(c,h)),0x8f,...long(map(x,8+h)));
 }
 code.push(0xaf,...long(map(19,8)),0xc9,0xae,0x21,0xf0,3,0x82,...word(heading.length),...heading);
 code.push(...compileCupGroupPalette(changes),...compileCupPaletteWords(competitionNamePalette(changes)),0xfa,0x68,0x28,0x6b);
 for(let half=0;half<2;half++){
  code.splice(lookupOperands[half],3,...long(codeCpu+code.length));
  for(let g=0;g<8;g++)code.push(...word(tile(cupGroupHeading(g).at(-1),half)));
 }
 return Uint8Array.from(code);
}
