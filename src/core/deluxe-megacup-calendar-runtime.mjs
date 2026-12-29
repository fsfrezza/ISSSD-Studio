import {validateMegaCupCalendar} from './deluxe-megacup-calendar.mjs';

const le16=v=>[v&255,v>>>8&255],le24=v=>[...le16(v),v>>>16&255];
const pc=cpu=>((cpu>>>16)&127)*0x8000+(cpu&0x7fff);
function checkBank(cpu,size){
 if(!Number.isInteger(cpu)||cpu<0x808000||cpu>0xffffff||(cpu&0xffff)<0x8000||(cpu&0xffff)+size>0x10000)throw Error('Megacopa: área de calendário fora do banco ROM.');
}
function asm(build){
 const code=[],labels=new Map(),branches=[];
 const emit=(...b)=>code.push(...b),label=name=>labels.set(name,code.length);
 const branch=(op,name)=>{emit(op,0);branches.push({at:code.length-1,name});};
 build({emit,label,branch});
 for(const {at,name} of branches){const d=labels.get(name)-at-1;if(!Number.isInteger(d)||d< -128||d>127)throw Error('Megacopa: salto inválido '+name);code[at]=d&255;}
 return Uint8Array.from(code);
}
// Native caller supplies A=0 (current round) or A=$FFFF (previous round).
// Offset bit 15 denotes return leg; the readers below invert each pair on
// demand. This avoids doubling the fixture table or modifying the RNG seed.
export function compileMegaCupCalendarRuntime(calendar,{fixturesCpu,offsetsCpu}){
 validateMegaCupCalendar(calendar);
 const n=calendar.teams.length,perLeg=n-1,legs=calendar.legs??1,total=perLeg*legs;
 if(n>60)throw Error('Megacopa: número de equipes excede a capacidade atual.');
 const offsets=new Uint8Array(8*total*2);
 for(let seed=0;seed<8;seed++)for(let r=0;r<total;r++){
  const value=calendar.orders[seed*perLeg+r%perLeg]*n|(r>=perLeg?0x8000:0);
  offsets.set(le16(value),(seed*total+r)*2);
 }
 // One padding byte makes the native 16-bit load safe at the last byte of
 // the last fixture. The byte readers only return its low byte.
 const fixtures=new Uint8Array(calendar.fixtures.length+1);fixtures.set(calendar.fixtures);
 checkBank(fixturesCpu,fixtures.length);checkBank(offsetsCpu,offsets.length);
 if(pc(fixturesCpu)<pc(offsetsCpu)+offsets.length&&pc(offsetsCpu)<pc(fixturesCpu)+fixtures.length)throw Error('Megacopa: tabelas do calendário sobrepostas.');
 const offsetRoutine=asm(({emit:e,label:l,branch:b})=>{
  e(0x08,0xda,0x5a,0xd8,0x18,0x6f,0x52,0x16,0x7e,0xc9,0xff,0xff);b(0xd0,'range');
  e(0xa9,0,0);b(0x80,'index'); // previous round at start: use first
  l('range');e(0xc9,...le16(total));b(0x90,'index');e(0xa9,...le16(total-1)); // after finish: last
  l('index');e(0x0a,0xa8,0xaf,0x24,0xdc,0x7e,0x29,7,0,0xaa,0x98);
  l('seed');e(0xe0,0,0);b(0xf0,'read');e(0x18,0x69,...le16(total*2),0xca);b(0x80,'seed');
  l('read');e(0xaa,0xbf,...le24(offsetsCpu),0x7a,0xfa,0x28,0x09,0,0,0x6b);
 });
 const pairRoutine=asm(({emit:e,label:l,branch:b})=>{
  e(0x08,0xda,0x98,0x29,0xff,0x7f,0xaa,0xbf,...le24(fixturesCpu),0xc0,0,0x80);b(0x90,'done');e(0xeb);
  l('done');e(0xfa,0x28,0x09,0,0,0x6b);
 });
 const byteRoutine=asm(({emit:e,label:l,branch:b})=>{
  e(0x08,0xda,0x98);b(0x10,'read');e(0x49,1,0x80);
  l('read');e(0xaa,0xbf,...le24(fixturesCpu),0x29,0xff,0,0xfa,0x28,0x09,0,0,0x6b);
 });
 // Native $8B:9720 has M=1 and X=0; keep the hidden high accumulator
 // byte as well as width, index registers, and original carry.
 const byte8Routine=asm(({emit:e,label:l,branch:b})=>{
  e(0x08,0xda,0xc2,0x20,0x48,0x98);b(0x10,'read');e(0x49,1,0x80);
  l('read');e(0xaa,0x68,0xe2,0x20,0xbf,...le24(fixturesCpu),0xfa,0x28,0x09,0,0x6b);
 });
 return {fixtures,offsets,offsetRoutine,pairRoutine,byteRoutine,byte8Routine,teams:n,rounds:total,legs};
}

// Guarded native consumers. This patch plan is deliberately not activated in
// a normal export until selection, ranking, paging, finish and password
// routines have been integrated as one coherent patch.
export function planNativeMegaCupCalendar(base,compiled,{offsetCpu,pairCpu,byteCpu,byte8Cpu,stubCpu=0x8bfe40}){
 for(const [cpu,code] of [[offsetCpu,compiled.offsetRoutine],[pairCpu,compiled.pairRoutine],[byteCpu,compiled.byteRoutine],[byte8Cpu,compiled.byte8Routine]])checkBank(cpu,code.length);
 if((stubCpu>>>16)!==0x8b)throw Error('Megacopa: leitores locais devem permanecer no banco 8B.');
 checkBank(stubCpu,15);
 const stubs=Uint8Array.of(0x22,...le24(byteCpu),0x60,0x22,...le24(pairCpu),0x60,0x22,...le24(byte8Cpu),0x60);
 const patches=[],add=(cpu,before,after)=>{
  const at=pc(cpu);if(before.length!==after.length||before.some((v,i)=>base[at+i]!==v))throw Error('Megacopa: assinatura nativa divergente '+cpu.toString(16));
  patches.push({at,before:Uint8Array.from(before),after:Uint8Array.from(after)});
 };
 add(stubCpu,Array(stubs.length).fill(255),stubs);
 // Keep STA $1E at 9681 (native scratch); replace the next load and
 // following opcode with a long call + RTS back to the original caller.
 add(0x8b9683,[0xaf,0x24,0xdc,0x7e,0xa0],[0x22,...le24(offsetCpu),0x60]);
 for(const [at,stub] of [[0x964a,stubCpu],[0x9667,stubCpu],[0x96d0,stubCpu+5],[0x9720,stubCpu+10],[0x9766,stubCpu+5],[0x99b1,stubCpu+5]])add(0x8b0000|at,[0xb9,0x44,0xe9],[0x20,...le16(stub&65535)]);
 // Team-count bounds for actual pair scanning and score writes, not the
 // distinct competition-completion bounds, which need state-machine work.
 for(const at of [0x96e1,0x96f4,0x972f,0x9750,0x9a23])add(0x8b0000|at,[0xc9,0x24,0],[0xc9,...le16(compiled.teams)]);
 for(const at of [0x96f9,0x9755])add(0x8b0000|at,[0xe9,0x24,0],[0xe9,...le16(compiled.teams)]);
 return patches;
}
