// The native bracket owns scrolling, flags, trophy and advancement.
// Only its wallpaper, empty panel and connector palettes are changed, before the native fade-in.
import {cupGroupVisual,cupGroupColors,cupGroupPalette,validateCupGroupVisual,compileCupPaletteWords} from './deluxe-cup-group-visual.mjs';
export const CUP_BRACKET_FADE_CALL=0x85d329;
export const CUP_BRACKET_FADE_ORIGINAL=Object.freeze([0x22,0x70,0x86,0x85]);
export const CUP_BRACKET_WORKSPACE=0x1c00;
const asGroup=c=>({...c,cupGroupVisual:c.cupBracketVisual});
export const cupBracketVisual=c=>cupGroupVisual(asGroup(c));
export const cupBracketColors=c=>cupGroupColors(asGroup(c));
export const cupBracketVisualActive=c=>cupBracketVisual(c).style!=='original';
export function validateCupBracketVisual(v){
 try{validateCupGroupVisual(v,{},1,{});if(v&&Object.keys(v.colors).some(k=>!['background','panel','border'].includes(k)))throw Error();}
 catch{throw Error('Copa do Mundo: configuração visual do chaveamento inválida.');}
}
export function cupBracketPalette(c){
 if(!cupBracketVisualActive(c))return [];
 const p=cupBracketColors(c),words=cupGroupPalette(asGroup(c)).filter(([i])=>i===0||i>=0x11&&i<=0x1f);
 const shade=(hex,t)=>[1,3,5].reduce((v,i,k)=>v|(Math.round(parseInt(hex.slice(i,i+2),16)*t*31/255)<<(5*k)),0);
 // Captured native BG palette 7: 71–77 are the empty matchup
 // panels; 78–7e are the connector lines. Preserve 7f and every OBJ.
 for(const [i,k,t] of [[0x71,'border',1],[0x72,'panel',1],[0x73,'border',.72],[0x74,'border',.35],[0x75,'panel',1],[0x76,'panel',.87],[0x77,'panel',.72]])words.push([i,shade(p[k],t)]);
 for(let i=0x78;i<=0x7e;i++)words.push([i,shade(p.border,cupBracketVisual(c).style==='contrast'?1:1-(i-0x78)*.09)]);
 return words;
}
export function compileCupBracketFade(changes){
 // Native fade depends on its caller stack, so preserve the return frame.
 return Uint8Array.from([0x08,0xc2,0x20,0x48,...compileCupPaletteWords(cupBracketPalette(changes)),0x68,0x28,0x5c,...CUP_BRACKET_FADE_ORIGINAL.slice(1)]);
}
