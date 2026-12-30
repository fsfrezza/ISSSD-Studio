// Shared native presentation scenes. Hooks run after screen setup and before
// the original fade/animation; never replace the state machine or game art.
import {cupGroupVisual,cupGroupColors,cupGroupPalette,validateCupGroupVisual,compileCupPaletteWords} from './deluxe-cup-group-visual.mjs';
import {announcementTallTiles} from './deluxe-match-announcement-layout.mjs';
import {gradeFreeSpans} from './deluxe-grade-runtime.mjs';
const fade=[0x22,0x70,0x86,0x85];
export const COMPETITION_PRESENTATIONS=Object.freeze({
 menu:{title:'Menu de consulta',call:0x8bc8bb,before:fade,refreshCall:0x8bc8c6,refreshBefore:[0x22,0x53,0x81,0x85],fields:['background','border']},
 defeat:{title:'Encerramento por derrota',call:0x8bc1f1,before:fade,fields:['background','text','shadow']},
 password:{title:'Senha e continuação',call:0x8af20a,before:fade,fields:['background']},
 victory:{title:'Celebração de vitória',fields:[]}
});
const asGroup=(changes,id)=>({...changes,cupGroupVisual:changes.competitionVisuals?.[id]});
export const competitionPresentation=(c,id)=>cupGroupVisual(asGroup(c,id));
export const competitionExitLabel=c=>c.competitionVisuals?.menu?.exitLabel??'SAIR';
export const competitionPresentationColors=(c,id)=>cupGroupColors(asGroup(c,id));
export function validateCompetitionPresentation(v){
 if(v===undefined)return;
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Apresentações da competição inválidas.');
 for(const [id,config] of Object.entries(v)){
  if(!Object.hasOwn(COMPETITION_PRESENTATIONS,id)||!config)throw Error('Apresentação da competição inválida.');
  const {exitLabel,hold,passwordTitle,motion,...visual}=config;
  validateCupGroupVisual(visual,{},1,{});
  if(exitLabel!==undefined&&(id!=='menu'||typeof exitLabel!=='string'||! /^[A-Z]{1,5}$/.test(exitLabel)))throw Error('Saída: informe de 1 a 5 letras.');
  if(passwordTitle!==undefined&&(id!=='password'||typeof passwordTitle!=='string'||! /^[A-Z0-9 !]{1,18}$/.test(passwordTitle)||!passwordTitle.trim()))throw Error('Senha: título inválido (até 18 caracteres).');
  if(hold!==undefined&&(!['defeat','victory'].includes(id)||!['short','original','long'].includes(hold)))throw Error('Duração da apresentação inválida.');
  if(motion!==undefined&&(id!=='victory'||!['original','fast','rapid','cut','stepped'].includes(motion)))throw Error('Movimento da celebração inválido.');
  if(id==='victory'&&config.style!=='original')throw Error('Celebração: preserve a composição nativa.');
  if(['defeat','password'].includes(id)&&!['original','clean'].includes(config.style))throw Error('Composição indisponível nesta apresentação.');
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
 if(id==='password'){
  // Preserve the brightness ordering in the stadium photo's two gradient palettes.
  return [0x20,0x30].flatMap((start,j)=>Array.from({length:15},(_,i)=>[start+i+1,rgb(p.background,Math.max(.10,1-(j*15+i)*.030))]));
 }
 if(id==='victory')return [];
 return [[0,rgb(p.background)],[1,rgb(p.text)],[2,rgb(p.text,.75)],[3,rgb(p.shadow)]];
}
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255];
// A compact label in the three existing BG2 character slots (0D–0F).
// No extra tilemap cells, cursor positions, or native actions are needed.
const exitFont={A:'25755',B:'65656',C:'71117',D:'65556',E:'71717',F:'71711',G:'71557',H:'55755',I:'72227',J:'44457',K:'55355',L:'11117',M:'57755',N:'57775',O:'75557',P:'75711',Q:'75574',R:'75755',S:'71747',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',Y:'55222',Z:'74217'};
export function competitionExitPixels(label){
 const pixels=new Uint8Array(24*8),start=Math.floor((24-(label.length*4-1))/2);
 for(const [i,c] of Array.from(label).entries()){
  const g=exitFont[c];if(!g)throw Error('Saída: caractere inválido.');
  for(let y=0;y<5;y++)for(let x=0;x<3;x++)if(Number(g[y])&(1<<x))pixels[(y+1)*24+start+i*4+x]=9;
 }
 return pixels;
}
export function compileCompetitionExitTiles(label){
 const pixels=competitionExitPixels(label),out=new Uint8Array(96);
 for(let t=0;t<3;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)for(let p=0;p<4;p++)if(pixels[y*24+t*8+x]&(1<<p))out[t*32+(p>>1)*16+y*2+(p&1)]|=1<<(7-x);
 return out;
}
function exitDma(cpu){
 const code=[0xda,0xaf,0x48,0,0x7e,0xc9,0,0x32,0xb0,3,0x82,0,0,0xc9,0xf6,0x35,0x90,3,0x82,0,0,0xaa];
 for(const [i,v]of [0x80|((cpu>>>16)<<8),0x1801,0x20d0,cpu&65535,96].entries())code.push(0xa9,...word(v),0x9f,...long(0x7e0000+i*2));
 code.push(0x8a,0x18,0x69,10,0,0x8f,0x48,0,0x7e);
 // BRL exits to PLX when the native DMA queue is outside its workspace.
 for(const at of [11,19])code.splice(at,2,...word(code.length-at-2));
 code.push(0xfa);
 return code;
}
export const competitionPasswordTitle=c=>c.competitionVisuals?.password?.passwordTitle??'PASSWORD!';
function passwordTitleWrites(base,title){
 if(!base)throw Error('Senha: ROM-base necessária para compor o título.');
 const code=[],t=title.padStart(title.length+Math.floor((18-title.length)/2),' ').padEnd(18,' ');
 // Captured BG3 map at VRAM $0800 / WRAM $7FE000. Only rows 5 and 6,
 // and only the header's 18 cells. The password itself starts on row 9.
 for(let h=0;h<2;h++)for(let i=0;i<18;i++){
  const cell=0x7fe000+2*((5+h)*32+7+i),tile=0x2800|announcementTallTiles(base,t[i])[h];
  code.push(0xa9,...word(tile),0x8f,...long(cell));
 }
 return [...code,...presentationDma(0x7fe140,0x08a0,128)];
}
function presentationDma(source,dest,length){
 const code=[0xda,0xaf,0x48,0,0x7e,0xc9,0,0x32,0xb0,3,0x82,0,0,0xc9,0xf6,0x35,0x90,3,0x82,0,0,0xaa];
 for(const [i,v]of [0x80|((source>>>16)<<8),0x1801,dest,source&65535,length].entries())code.push(0xa9,...word(v),0x9f,...long(0x7e0000+i*2));
 code.push(0x8a,0x18,0x69,10,0,0x8f,0x48,0,0x7e);
 for(const at of [11,19])code.splice(at,2,...word(code.length-at-2));
 code.push(0xfa);return code;
}
export function compileCompetitionPresentation(c,id,mask,refresh=false,exitCpu=0,base){
 const s=COMPETITION_PRESENTATIONS[id],before=refresh?s.refreshBefore:s.before,palette=compileCupPaletteWords(competitionPresentationPalette(c,id));
 if(id==='menu'&&!refresh&&exitCpu)palette.push(...exitDma(exitCpu));
 if(id==='password'&&c.competitionVisuals?.password?.passwordTitle)palette.push(...passwordTitleWrites(base,competitionPasswordTitle(c)));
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
 const active=Object.keys(COMPETITION_PRESENTATIONS).filter(id=>COMPETITION_PRESENTATIONS[id].call&&(id==='menu'||competitionPresentation(changes,id).style!=='original'||id==='password'&&changes.competitionVisuals?.password?.passwordTitle));
 const timed=[];
 // These native counters govern the wait before the end screen accepts input
 // (defeat) and the final celebration hold (victory), not the match or SRAM.
 // The original celebration task is also used outside the two competitions.
 for(const [id,address,original,values] of [['defeat',0x8bc205,0x120,{short:0x60,long:0x1e0}],['victory',0x8bc68e,0x180,{short:0xc0,long:0x240}]]){
  const hold=changes.competitionVisuals?.[id]?.hold;if(!hold||hold==='original')continue;
  const at=pc(address);
  if([0xc9,...word(original)].some((v,i)=>base[at+i]!==v||out[at+i]!==v))throw Error('Duração da apresentação: assinatura incompatível '+id);
  out.set(word(values[hold]),at+1);timed.push(id);
 }
 // $50 is the native forward-scroll step; 2, 4 and 128 divide the original
 // 128-pixel travel evenly, without changing the destination or task phases.
 const motion=changes.competitionVisuals?.victory?.motion;
 if(motion&&motion!=='original'){
  const at=pc(0x8bc51e),signature=[0xa9,1,0,0x85,0x50];
  if(signature.some((v,i)=>base[at+i]!==v||out[at+i]!==v))throw Error('Movimento da celebração: assinatura incompatível.');
  out[at+1]={fast:2,rapid:4,cut:128,stepped:8}[motion];timed.push('victory');
  if(motion==='stepped'){
   // Native phase 5 advances one pixel once per three frames. Eight
   // pixels per 24 frames preserve the time but create discrete steps.
   const tick=pc(0x8bc5b4),before=[0xa5,0x46,0x49,3,0];
   if(before.some((v,i)=>base[tick+i]!==v||out[tick+i]!==v))throw Error('Cadência da celebração: assinatura incompatível.');
   out[tick+3]=24;
  }
 }
 if(!active.length)return [...new Set(timed)];
 const free=gradeFreeSpans(out,0x400).sort((a,b)=>a.end-a.start-(b.end-b.start));
 const exit=compileCompetitionExitTiles(competitionExitLabel(changes)),slot=free.find(f=>f.end-f.start>=exit.length);
 if(!slot)throw Error('Apresentações: espaço insuficiente para o texto de saída.');
 const exitAt=slot.end-exit.length;slot.end=exitAt;out.set(exit,exitAt);
 for(const id of active)for(const refresh of COMPETITION_PRESENTATIONS[id].refreshCall?[false,true]:[false]){
  const s=COMPETITION_PRESENTATIONS[id],at=pc(refresh?s.refreshCall:s.call),code=compileCompetitionPresentation(changes,id,mask,refresh,cpu(exitAt),base);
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
 return [...new Set([...active,...timed])];
}
