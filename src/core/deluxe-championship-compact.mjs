// Experimental native World Cup runtime. Retain the native
// records and ranking semantics; compact the group stride from six to four.
import {cupBracketVisualActive,compileCupBracketFade,CUP_BRACKET_FADE_CALL,CUP_BRACKET_FADE_ORIGINAL,CUP_BRACKET_WORKSPACE} from './deluxe-cup-bracket-visual.mjs';
import {compileCupGroupHeader,CUP_HEADER_CALL,CUP_HEADER_ORIGINAL,CUP_HEADER_WORKSPACE} from './deluxe-championship-header.mjs';
import {compileChampionshipSave,CHAMPIONSHIP_SAVE} from './deluxe-championship-save.mjs';
import {compileMegaCupEligibility} from './deluxe-megacup-eligibility.mjs';
import {championshipRuntimePots,compileChampionshipDraw} from './deluxe-championship-draw.mjs';
const le16=v=>[v&255,v>>>8&255],le24=v=>[...le16(v),v>>>16&255];
const pc=address=>((address>>>16)&127)*32768+(address&32767);
const cpu=offset=>0x808000|((offset>>>15)<<16)|(offset&32767);
export const CHAMPIONSHIP_COMPACT_TABLES=Object.freeze([
 {original:0xf856,base:0xdc00,stride:4,sites:[[0xbbbe,0xbd],[0xbc11,0xbd],[0xbd15,0xbd]]},
 {original:0xf862,base:0,stride:4,sites:[[0xbd42,0xbf],[0xbe8d,0xbf],[0xbf6b,0xbf],[0xc16b,0xbf],[0xcc20,0xbd],[0xd227,0xbf]]},
 {original:0xf86e,base:0xddcf,stride:4,sites:[[0xcfa4,0xbf]]},
 {original:0xf87a,base:0xdc24,stride:24,sites:[[0xcbbe,0x79],[0xd254,0x7f]]},
 {original:0xf886,base:0xdcfc,stride:20,sites:[[0xcb58,0x7d],[0xcb6d,0x7d]]}
]);
// More groups, not larger groups: arrays fit native storage, including
// 192 bytes of six-byte statistics and 160 bytes of five-byte results.
export function planChampionshipCompactTables(base,{tableCpu=0x8bfe60}={}){
 if((tableCpu>>>16)!==0x8b||(tableCpu&65535)<0x8000||(tableCpu&65535)+96>65536)throw Error('Campeonato: tabelas compactas precisam do banco 8B.');
 const patches=[];
 const add=(address,before,after)=>{
  const at=pc(address);
  if(before.length!==after.length||before.some((v,i)=>base[at+i]!==v))throw Error('Campeonato: assinatura incompatível '+address.toString(16));
  patches.push({at,before:Uint8Array.from(before),after:Uint8Array.from(after)});
 };
 const tables=[];
 for(const [i,s] of CHAMPIONSHIP_COMPACT_TABLES.entries()){
  const originalStride=s.stride/4*6;
  const old=Array.from({length:6},(_,g)=>le16(s.base+g*originalStride)).flat();
  if(old.some((v,k)=>base[pc(0x8b0000|s.original)+k]!==v))throw Error('Campeonato: tabela de origem incompatível '+s.original.toString(16));
  const target=(tableCpu&65535)+i*16,values=Array.from({length:8},(_,g)=>s.base+g*s.stride);
  tables.push({address:0x8b0000|target,values});
  add(0x8b0000|target,Array(16).fill(255),values.flatMap(le16));
  for(const [a,op] of s.sites){
   const long=op===0xbf||op===0x7f;
   add(0x850000|a,[op,...le16(s.original),...(long?[0x8b]:[])],[op,...le16(target),...(long?[0x8b]:[])]);
  }
 }
 // C001 sets number of groups for main phase; CA1C is the loop that
 // processes the other groups in the later (four-team) main phase.
 add(0x85c049,[0xa9,6,0],[0xa9,8,0]);
 add(0x85ca1c,[0xc9,12,0],[0xc9,16,0]);
 // Preserve native sort and take only the first/second-ranked IDs.
 // Adjacent pairs form the original bracket; same-group qualifiers
 // are allocated to opposite halves.
 const first=[0,8,2,10,4,12,6,14],second=[9,1,11,3,13,5,15,7];
 const bracketAt=tableCpu+80;
 add(bracketAt,Array(16).fill(255),[...first,...second]);
 add(0x85d92e,[0xbf,0x63,0xf5,0x8b],[0xbf,...le24(bracketAt)]);
 add(0x85d93e,[0xbf,0x69,0xf5,0x8b],[0xbf,...le24(bracketAt+8)]);
 add(0x85d95b,[0x64,0x22],[0x6b,0xea]); // no best-third-place selection
 // Native transition randomly swaps the player into another bracket slot.
 // Preserve the decided group crossovers instead.
 add(0x85b73d,[0x22,0x21,0x84,0x85],[0x80,0x1c,0xea,0xea]);
 return {tables,patches};
}
// Native password generation temporarily divides knockout IDs by two,
// then restores them in place. The legacy restore bound ($54) destroys
// expanded teams before the round of 16 even begins. The final display
// also treats IDs outside its original bound ($56) as missing finalists.
export function planChampionshipExpandedIdBounds(changes){
 const teamBound=(changes.structure?.teams.length??36)*2;
 if(teamBound<=0x48)return [];
 if(teamBound>120)throw Error('Copa do Mundo: limite de equipes incompatível com a senha nativa.');
 return [
  ...[0x83f96b,0x83f991].map(address=>({address,before:[0xc9,0x54],after:[0xc9,teamBound]})),
  ...[0x85d5ac,0x85d5bb].map(address=>({address,before:[0xc9,0x56],after:[0xc9,teamBound]}))
 ];
}
export function applyChampionshipDiagnostic(input,base,changes,{megaHooks,battery=false,romSpace}={}){
 const out=new Uint8Array(0x400000).fill(255);out.set(input);
 const {patches,tables}=planChampionshipCompactTables(base);
 const add=(address,before,after)=>{const at=pc(address);if(before.length!==after.length||before.some((v,i)=>base[at+i]!==v))throw Error('Campeonato: assinatura incompatível '+address.toString(16));patches.push({at,before:Uint8Array.from(before),after:Uint8Array.from(after)});};
 // Native routine initialization, then draw into transient statistics
 // area (cleared immediately after copying 32 byte IDs). No new screen.
 const reserveSize=cupBracketVisualActive(changes)?0x2000:0x1c00;
 let free=romSpace?.take('Copa do Mundo',reserveSize,16)??-1;
 if(free<0)for(let at=0x200000;at+reserveSize<=out.length;at+=16){
  if(at>=0x380000&&at<0x3a0000){at=0x3a0000-16;continue;}
  if((at&32767)+reserveSize>32768){at=(at|32767)-15;continue;}
  if(out.subarray(at,at+reserveSize).every(v=>v===255)){free=at;break;}
 }
 if(free<0)throw Error('Campeonato: sem espaço.');
 const draw=compileChampionshipDraw(changes,cpu(free),0x7edc24),drawCpu=cpu(free+64);
 if(draw.code.length+64>0x1800)throw Error('Campeonato: reserva excedida.');
 out.set(draw.table,free);out.set(draw.code,free+64);
 const eligibilityAt=free+64+draw.code.length;
 const eligible=compileMegaCupEligibility(championshipRuntimePots(changes).flat(),cpu(eligibilityAt),{modeMask:0x00fe,mode:4,nextCpu:megaHooks?.eligibleCpu});
 if(eligibilityAt+eligible.table.length+eligible.code.length>free+0x1800)throw Error('Campeonato: reserva excedida.');
 out.set(eligible.table,eligibilityAt);out.set(eligible.code,eligibilityAt+eligible.table.length);
 const hook=(address,original,expected,after)=>{
  add(address,original,after);
  patches.at(-1).before=Uint8Array.from(expected);
 };
 hook(0x85ad5b,[0xa6,0x2c,0xa5,0x26],megaHooks?[0x5c,...le24(megaHooks.eligibleCpu)]:[0xa6,0x2c,0xa5,0x26],[0x5c,...le24(cpu(eligibilityAt+eligible.table.length))]);
 if(battery){
  if(megaHooks&&(!megaHooks.saveCpu||!megaHooks.loadCpu))throw Error('Copa do Mundo: batería da Liga Mundial não instalada.');
  const oldSaveCpu=megaHooks?.saveCpu??0x86ce00,oldLoadCpu=megaHooks?.loadCpu??0x83f674;
  const snapshot=compileChampionshipSave(changes,{oldSaveCpu,oldLoadCpu});
  const saveAt=eligibilityAt+eligible.table.length+eligible.code.length,loadAt=saveAt+snapshot.save.length;
  if(loadAt+snapshot.load.length>free+0x1800)throw Error('Copa do Mundo: reserva de bateria excedida.');
  out.set(snapshot.save,saveAt);out.set(snapshot.load,loadAt);
  hook(0x8af205,[0x22,0x64,0xcb,0x86],[0x22,...le24(oldSaveCpu)],[0x22,...le24(cpu(saveAt))]);
  hook(0x8aeabb,[0x22,0x74,0xf6,0x83],[0x22,...le24(oldLoadCpu)],[0x22,...le24(cpu(loadAt))]);
 }

 for(const {address,before,after} of planChampionshipExpandedIdBounds(changes))add(address,before,after);

 // The fixed qualifying header is not valid for the eight-group format.
 // Use the native tilemap after its original draw, before the fade-in.
 const headerAt=free+CUP_HEADER_WORKSPACE,headerCpu=cpu(headerAt),header=compileCupGroupHeader(base,headerCpu,changes);
 if(headerAt+header.length>free+reserveSize||out.subarray(headerAt,headerAt+header.length).some(v=>v!==255))throw Error('Copa do Mundo: reserva de cabeçalho ocupada.');
 out.set(header,headerAt);
 add(CUP_HEADER_CALL,CUP_HEADER_ORIGINAL,[0x22,...le24(headerCpu)]);
 if(cupBracketVisualActive(changes)){
  const at=free+CUP_BRACKET_WORKSPACE,code=compileCupBracketFade(changes,cpu(at));
  if(at+code.length>free+reserveSize||out.subarray(at,at+code.length).some(v=>v!==255))throw Error('Copa do Mundo: reserva visual do chaveamento ocupada.');
  out.set(code,at);add(CUP_BRACKET_FADE_CALL,CUP_BRACKET_FADE_ORIGINAL,[0x22,...le24(cpu(at))]);
 }
 // Reposition the native standings formatter rather than modifying records:
 // wins 21->24, points (two digits) 29->20, losses 24->30; draws stay 27.
 for(const [address,from,to] of [[0x85d19e,0x15,0x18],[0x85d1bc,0x1d,0x14],[0x85d1cb,0x18,0x1e]])add(address,[from,0],[to,0]);
 // Next-match icons must index the four flags loaded for this group,
 // not the indices of all 32 teams in the tournament.
 for(const address of [0x85c6a4,0x85c6ca])add(address,[0x20,0x62,0xc1,0x98,0x0a],[0x29,3,0,0x0a,0xea]);


 // Native RNG supplies the seed. An invalid player is blocked at
 // confirmation; BRK remains an invariant trap in this diagnostic only.
 const wrapper=[
  0x0b,0xa9,0,0,0x5b,0x8b, // DP=0, save DB
  0x20,0x5a,0xbd, // original reset
  0xa9,2,0,0x22,1,0xc0,0x85, // phase 2
  0xae,0xa0,0x0d,0xda,0x22,0xf3,0x83,0x85,0xfa,
  0x22,...le24(drawCpu),
  0xaf,0x66,0xdc,0x7e,0xc9,0xff,0xff,0xd0,2,0x00,0x00,
  0x0a,0x8d,0x5e,0x16, // current group (word index)
  0xa2,0,0,0xa0,0,0, // X=input word index, Y=byte index
  0xbf,0x24,0xdc,0x7e,0xda,0xbb,0xe2,0x20,0x9f,0,0xdc,0x7e,0xc2,0x20,0xfa,
  0xe8,0xe8,0xc8,0xc0,32,0,0x90,0xe9,
  // clear transient scratch, including the two metadata words
  0xa2,0,0,0xa9,0,0,0x9f,0x24,0xdc,0x7e,0xe8,0xe8,0xe0,68,0,0x90,0xf5,
  0xf4,0x8b,0x8b,0xab,0xab,0x20,0x11,0xbd, // original player ordering
  0xab,0xa9,5,0,0x8d,0x48,0x16,0xa9,2,0,0x8d,0x40,0x16,0x2b,0x6b // native main-phase mode, not qualifier
 ];
 const local=0x85fc90;
 add(local,Array(wrapper.length).fill(255),wrapper);
 add(0x85b5b5,[0xa9,1,0,0x22,1,0xc0,0x85,0x20,0xca,0xb5],[0x22,...le24(local),...Array(6).fill(0xea)]);
 if(battery){
  // The native password continuation regenerates the first group and
  // previous fixtures. Our validated snapshot already contains them.
  const resumeCpu=local+wrapper.length;
  const savedWord=a=>[0xaf,...le24(CHAMPIONSHIP_SAVE.metadata+CHAMPIONSHIP_SAVE.fields.indexOf(a)*2),0x8d,...le16(a)];
  const resume=[
   0xad,0x48,0x16,0x89,4,0,0xf0,56,
   0xad,0x5a,0x16,0xc9,8,0,0xd0,48,
   0xad,0x5c,0x16,0xc9,4,0,0xd0,40,
   ...savedWord(0x1658),...savedWord(0x165e),
   0xad,0x48,0x16,0x89,0x18,0,0xd0,10,
   0x22,...le24(0x85cf29),0x22,...le24(0x85c249),0x80,4,
   0x22,...le24(0x85d756),
   0x5c,...le24(0x85b7b2),
   0xad,0x48,0x16,0x89,0x18,0,0x5c,...le24(0x85b770)
  ];
  add(resumeCpu,Array(resume.length).fill(255),resume);
  add(0x85b76a,[0xad,0x48,0x16,0x89,0x18,0],[0x5c,...le24(resumeCpu),0xea,0xea]);
 }

 for(const p of patches)if(p.before.some((v,i)=>out[p.at+i]!==v))throw Error('Campeonato: conflito '+p.at.toString(16));
 for(const p of patches)out.set(p.after,p.at);
 out[0x7fd7]=12;out.set([255,255,0,0],0x7fdc);const sum=out.reduce((s,b)=>(s+b)&65535,0);out.set([...le16(sum^65535),...le16(sum)],0x7fdc);
 return {rom:out,patches,tables,draw};
}
