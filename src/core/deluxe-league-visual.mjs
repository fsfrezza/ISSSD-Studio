// Optional native league table styles. No changes to the calendar, scores,
// sprites, player selection, or ranking algorithm.
import {cupGroupVisual,cupGroupColors,cupGroupPalette,compileCupGroupPalette,validateCupGroupVisual,compileCupPaletteWords,competitionNamePalette} from './deluxe-cup-group-visual.mjs';
import {announcementTallTiles} from './deluxe-match-announcement-layout.mjs';
export const LEAGUE_TABLE_SCREENS=Object.freeze({fixtures:{call:0x8b940f,title:'JOGOS DA RODADA'},results:{call:0x8b9491,title:'RESULTADOS'},standings:{call:0x8b94e9,title:'CLASSIFICACAO'}});
export const LEAGUE_FADE_CALL=Object.freeze([0x22,0x70,0x86,0x85]);
const asCup=c=>({...c,cupGroupVisual:c.leagueVisual});
export const leagueVisual=c=>cupGroupVisual(asCup(c));
export const leagueColors=c=>cupGroupColors(asCup(c));
export const leaguePalette=c=>cupGroupPalette(asCup(c));
export const leagueVisualActive=c=>leagueVisual(c).style!=='original';
export const LEAGUE_TABLE_LABELS=Object.freeze({wins:'VIT',losses:'DER'});
export const leagueTableLabels=c=>({...LEAGUE_TABLE_LABELS,...c.leagueVisual?.labels});
export const LEAGUE_HEADINGS=Object.freeze({title:'LIGA MUNDIAL',standings:'CLASSIFICACAO',fixtures:'JOGOS DA RODADA',results:'RESULTADOS',round:'RODADA'});
export const LEAGUE_HEADING_LIMITS=Object.freeze({title:14,standings:14,fixtures:24,results:24,round:6});
export const leagueHeadings=c=>({...LEAGUE_HEADINGS,...c.leagueVisual?.headings});
export function validateLeagueVisual(v){try{validateCupGroupVisual(v,LEAGUE_TABLE_LABELS,4,LEAGUE_HEADING_LIMITS);}catch{throw Error('Liga Mundial: configuração visual da tabela inválida.');}}
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255];
const map=(x,y)=>0x7fe000+2*(32*y+x);
const tile=(base,c,half)=>0x2000|(c==='0'?0xc0:announcementTallTiles(base,c)[half]);
const roundText=(n,total)=>String(n).padStart(String(total).length,' ')+'/'+total;
export function leagueRoundLabel(n,total,changes={}){return leagueHeadings(changes).round+' '+roundText(n,total);}
export function leagueRoundTiles(base,total){
 if(!Number.isInteger(total)||total<1||total>118)throw Error('Liga Mundial: total de rodadas inválido.');
 // 16-byte stride: three digits (space-padded), two 16-bit glyph halves each.
 return Uint8Array.from(Array.from({length:total},(_,i)=>{
  const s=String(i+1).padStart(3,' ');
  return [...Array.from(s,c=>word(tile(base,c,0))).flat(),0,0,...Array.from(s,c=>word(tile(base,c,1))).flat(),0,0];
 }).flat());
}
export function compileLeaguePalette(changes){return Uint8Array.from([0x08,0xc2,0x30,0x48,...compileCupGroupPalette(asCup(changes)),...compileCupPaletteWords(competitionNamePalette(asCup(changes))),0x68,0x28,0x6b]);}
export function compileLeagueHeader(base,scene,total,roundCpu,paletteCpu,changes={}){
 if(!Object.hasOwn(LEAGUE_TABLE_SCREENS,scene))throw Error('Liga Mundial: tela visual inválida.');
 if(total<1||total>118||!Number.isInteger(total))throw Error('Liga Mundial: rodadas inválidas.');
 const headings=leagueHeadings(changes),standings=scene==='standings',code=[0x08,0xc2,0x30,0x48,0xda,0xd8];
 const emit=(...v)=>code.push(...v),store=(x,y,c,h)=>emit(0xa9,...word(tile(base,c,h)),0x8f,...long(map(x,y)));
 // Erase only the decorative BG1 logo, preserving the standings frame.
 for(let y=1;y<=2;y++)for(let x=17;x<31;x++)emit(0xa9,0,0,0x8f,...long(0x7fd000+2*(y*32+x)));
 function field(t,x,y,w){
  const s=t.padStart(t.length+Math.floor((w-t.length)/2),' ').padEnd(w,' ');
  for(let h=0;h<2;h++)for(let i=0;i<w;i++)store(x+i,y+h,s[i],h);
 }
 field(headings.title,standings?17:8,1,standings?14:16);
 if(standings){
  field(headings.standings,2,2,14);field(leagueTableLabels(changes).wins,20,4,4);field(leagueTableLabels(changes).losses,26,4,4);
 }else field(headings[scene],4,6,24);
 const x=2,y=4,w=standings?14:28;
 const digits=String(total).length,template=headings.round+' '+' '.repeat(digits)+'/'+total;
 const start=x+Math.floor((w-template.length)/2);
 field(template,x,y,w);
 // Fixtures use the current zero-based round. Results and standings use
 // the completed round (native $1652 has already advanced).
 emit(0xaf,0x52,0x16,0x7e);
 if(scene!=='fixtures')emit(0xc9,0,0,0xf0,1,0x3a);
 emit(0xc9,...word(total),0x90,3,0xa9,...word(total-1),0x0a,0x0a,0x0a,0x0a,0xaa);
 for(let h=0;h<2;h++)for(let i=0;i<digits;i++){
  emit(0xbf,...long(roundCpu+h*8+(3-digits+i)*2),0x8f,...long(map(start+headings.round.length+1+i,y+h)));
 }
 // The map was already uploaded by the native initialization task. Queue
 // only the changed header rows for the next VBlank, before fade-in.
 // Native DMA queue: VMAIN/bank, mode/B-bus, VRAM word, source, byte count.
 emit(0xaf,0x48,0,0x7e,0xc9,0,0x32,0xb0,3,0x82,0,0,0xc9,0xed,0x35,0x90,3,0x82,0,0,0xaa);
 const jump1=code.length-11,jump2=code.length-3;
 for(const [dest,source,length] of [[0x0000,0xd000,192],[0x0800,0xe000,512]]){
  for(const [i,v] of [0x7f80,0x1801,dest,source,length].entries())emit(0xa9,...word(v),0x9f,...long(0x7e0000+i*2));
  emit(0x8a,0x18,0x69,10,0,0xaa);
 }
 emit(0x8a,0x8f,0x48,0,0x7e);
 for(const at of [jump1,jump2])code.splice(at,2,...word(code.length-at-2));
 // The native fade reads the caller return address from the stack. Tail-jump
 // rather than adding a second return frame.
 emit(0x22,...long(paletteCpu),0xfa,0x68,0x28,0x5c,...LEAGUE_FADE_CALL.slice(1));
 return Uint8Array.from(code);
}
