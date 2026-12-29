// Shared native presentation scenes. Hooks run after screen setup and before
// the original fade/animation; never replace the state machine or game art.
import {cupGroupVisual,cupGroupColors,cupGroupPalette,validateCupGroupVisual,compileCupPaletteWords} from './deluxe-cup-group-visual.mjs';
import {gradeFreeSpans} from './deluxe-grade-runtime.mjs';
const fade=[0x22,0x70,0x86,0x85];
export const COMPETITION_PRESENTATIONS=Object.freeze({
 menu:{title:'Menu de consulta',call:0x8bc8bb,before:fade,refreshCall:0x8bc8c6,refreshBefore:[0x22,0x53,0x81,0x85],fields:['background','border']},
 defeat:{title:'Encerramento por derrota',call:0x8bc1f1,before:fade,fields:['background','text','shadow']}
});
const asGroup=(changes,id)=>({...changes,cupGroupVisual:changes.competitionVisuals?.[id]});
export const competitionPresentation=(c,id)=>cupGroupVisual(asGroup(c,id));
export const competitionPresentationColors=(c,id)=>cupGroupColors(asGroup(c,id));
export function validateCompetitionPresentation(v){
 if(v===undefined)return;
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Apresentações da competição inválidas.');
 for(const [id,config] of Object.entries(v)){
  if(!Object.hasOwn(COMPETITION_PRESENTATIONS,id)||!config)throw Error('Apresentação da competição inválida.');
  validateCupGroupVisual(config);
  if(id==='defeat'&&config.style==='textured')throw Error('A tela de derrota não possui fundo texturizado.');
  if(Object.keys(config.colors).some(k=>!COMPETITION_PRESENTATIONS[id].fields.includes(k)))throw Error('Cor não disponível na apresentação da competição.');
 }
}
const rgb=(s,t=1)=>[1,3,5].reduce((n,i,k)=>n|(Math.round(parseInt(s.slice(i,i+2),16)*t*31/255)<<(5*k)),0);
export function competitionPresentationPalette(c,id){
 const v=competitionPresentation(c,id);if(v.style==='original')return [];
 const p=competitionPresentationColors(c,id);
 if(id==='menu'){
  // The wallpaper uses palette 1; the frame's light and dark edges
  // use the last two BG palette 7 entries. The native text/cursor stays intact.
  const words=cupGroupPalette(asGroup(c,id)).filter(([i])=>i===0||i>=0x11&&i<=0x1f);
  words.push([0x7e,rgb(p.border)],[0x7f,rgb(p.border,.64)]);
  return words;
 }
 return [[0,rgb(p.background)],[1,rgb(p.text)],[2,rgb(p.text,.75)],[3,rgb(p.shadow)]];
}
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255];
export function compileCompetitionPresentation(c,id,mask,refresh=false){
 const s=COMPETITION_PRESENTATIONS[id],before=refresh?s.refreshBefore:s.before,palette=compileCupPaletteWords(competitionPresentationPalette(c,id));
 // No modifications for other game modes. Tail jump preserves caller's
 // return address, including the fade routine's native stack convention.
 return Uint8Array.from([0x08,0xc2,0x20,0x48,0xaf,0x48,0x16,0x7e,0x89,...word(mask),0xd0,3,0x82,...word(palette.length),...palette,0x68,0x28,0x5c,...before.slice(1)]);
}
// The native fade temporarily restores its own palette, so apply the menu
// colors during fade as well. Guard its exact continuation (bank 8B:C8C0),
// and replay the two displaced instructions for every other screen.
export const COMPETITION_FADE_HOOK={call:0x8586dd,before:[0xad,0x0e,0x14,0x0d,0x1c,0x14]};
export function compileCompetitionMenuFade(c,mask){
 const palette=compileCupPaletteWords(competitionPresentationPalette(c,'menu'));
 const guard=[],refs=[];
 const skip=op=>{guard.push(op,3,0x82,0,0);refs.push(guard.length-2);};
 guard.push(0xaf,0x46,0x14,0x7e,0xc9,0xc0,0xc8);skip(0xf0);
 guard.push(0xaf,0x48,0x14,0x7e,0x29,0xff,0,0xc9,0x8b,0);skip(0xf0);
 guard.push(0xaf,0x48,0x16,0x7e,0x89,...word(mask));skip(0xd0);
 for(const at of refs)guard.splice(at,2,...word(guard.length+palette.length-at-2));
 return Uint8Array.from([0x08,0xc2,0x20,0x48,...guard,...palette,0x68,0x28,...COMPETITION_FADE_HOOK.before,0x5c,...long(0x8586e3)]);
}
const pc=a=>((a>>>16)&127)*32768+(a&32767),cpu=p=>0x808000|((p>>>15)<<16)|(p&32767);
export function applyCompetitionPresentations(out,base,changes,{championshipApplied,megaCupApplied}){
 const mask=(championshipApplied?4:0)|(megaCupApplied?0x20:0);
 if(!mask)return [];
 const active=Object.keys(COMPETITION_PRESENTATIONS).filter(id=>competitionPresentation(changes,id).style!=='original');
 if(!active.length)return [];
 const free=gradeFreeSpans(out,0x400).sort((a,b)=>a.end-a.start-(b.end-b.start));
 for(const id of active)for(const refresh of COMPETITION_PRESENTATIONS[id].refreshCall?[false,true]:[false]){
  const s=COMPETITION_PRESENTATIONS[id],at=pc(refresh?s.refreshCall:s.call),code=compileCompetitionPresentation(changes,id,mask,refresh);
  if((refresh?s.refreshBefore:s.before).some((v,i)=>out[at+i]!==v||base[at+i]!==v))throw Error('Apresentação da competição: assinatura incompatível '+id);
  const f=free.find(f=>f.end-f.start>=code.length);if(!f)throw Error('Apresentações da competição: espaço insuficiente.');
  const dest=f.end-code.length;f.end=dest;out.set(code,dest);out.set([0x22,...long(cpu(dest))],at);
 }
 if(active.includes('menu')){
  const {call,before}=COMPETITION_FADE_HOOK,at=pc(call),code=compileCompetitionMenuFade(changes,mask);
  if(before.some((v,i)=>out[at+i]!==v||base[at+i]!==v))throw Error('Apresentação: assinatura do fade incompatível.');
  const f=free.find(f=>f.end-f.start>=code.length);if(!f)throw Error('Apresentações: espaço insuficiente para o fade.');
  const dest=f.end-code.length;out.set(code,dest);out.set([0x5c,...long(cpu(dest)),0xea,0xea],at);
 }
 return active;
}
