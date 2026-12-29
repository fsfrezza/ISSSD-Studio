// Internal integration probe. Do not call from normal ROM export until
// competition end-state, password restore and restricted team selection
// are verified. All patches are made on a copy and checked against base.
import {compileExpandedMegaCupCalendar} from './deluxe-megacup-calendar.mjs';
import {compileMegaCupCalendarRuntime,planNativeMegaCupCalendar} from './deluxe-megacup-calendar-runtime.mjs';
import {compileMegaCupStandingsRoutine,compactMegaCupReadRoutine,planMegaCupCompactConsumers,MEGACUP_WRAM} from './deluxe-megacup-standings.mjs';
const le16=v=>[v&255,v>>>8&255],le24=v=>[...le16(v),v>>>16&255];
const cpu=at=>0x800000|((at>>>15)<<16)|0x8000|(at&32767);
const pc=address=>((address>>>16)&127)*32768+(address&32767);
function reserveBank(out,size){
 for(let at=0x200000;at+size<=out.length;at+=16){
  if((at&32767)+size>32768){at=(at|32767)-15;continue;}
  if(out.subarray(at,at+size).every(v=>v===255))return at;
 }
 throw Error('Megacopa: espaço para o protótipo indisponível.');
}
export function stageMegaCupPrototype(input,base,changes){
 const calendar=compileExpandedMegaCupCalendar(changes),n=calendar.teams.length,pages=n/6;
 if(!Number.isInteger(pages))throw Error('Megacopa: a paginação atual exige grupos completos de seis.');
 const out=new Uint8Array(0x400000).fill(255);out.set(input);
 const begin=reserveBank(out,0x2000);let cursor=begin;
 const write=data=>{const at=cursor;if(at+data.length>begin+0x2000)throw Error('Megacopa: reserva excedida.');out.set(data,at);cursor+=data.length;return cpu(at);};
 const fixturesCpu=write(Uint8Array.from([...calendar.fixtures,0]));
 const offsetsCpu=cpu(cursor),compiled=compileMegaCupCalendarRuntime(calendar,{fixturesCpu,offsetsCpu});
 write(compiled.offsets);
 const offsetCpu=write(compiled.offsetRoutine),pairCpu=write(compiled.pairRoutine),byteCpu=write(compiled.byteRoutine),byte8Cpu=write(compiled.byte8Routine);
 const teamsCpu=cpu(cursor),standings=compileMegaCupStandingsRoutine(calendar.teams,teamsCpu);
 write(standings.table);const rankCpu=write(standings.code),readers={
  first:write(compactMegaCupReadRoutine(MEGACUP_WRAM.sorted,true)),
  sorted:write(compactMegaCupReadRoutine(MEGACUP_WRAM.sorted)),
  rank:write(compactMegaCupReadRoutine(MEGACUP_WRAM.ranks))
 };
 const fixturesPages=write(Uint8Array.from(Array.from({length:pages},(_,i)=>i*6).flatMap(le16)));
 const rankingPages=write(Uint8Array.from(Array.from({length:pages},(_,i)=>i*12).flatMap(le16)));
 const arrows=write(Uint8Array.from(Array.from({length:pages},(_,i)=>i===0?0xf87a:i===pages-1?0xf871:0xf860).flatMap(le16)));
 const pageRankCpu=write(Uint8Array.of(0xbf,...le24(rankingPages),0x6b));
 const patches=[...planNativeMegaCupCalendar(base,compiled,{offsetCpu,pairCpu,byteCpu,byte8Cpu}),...planMegaCupCompactConsumers(base,readers)];
 const add=(address,before,after)=>{const at=pc(address);if(before.length!==after.length||before.some((v,i)=>base[at+i]!==v))throw Error('Megacopa: assinatura incompatível '+address.toString(16));patches.push({at,before:Uint8Array.from(before),after:Uint8Array.from(after)});};
 // Replace the native sorter + rank passes together. The new sorter
 // generates both arrays without writing the game's sprite/object list.
 add(0x8b9f19,[0x22,0xb8,0x89,0x80,0xa2],[0x22,...le24(rankCpu),0x60]);
 add(0x8b9f83,[0xa2],[0x60]);
 const local=0x8bfe4f,localBytes=Uint8Array.of(
  0xda,0xbb,0xbf,...le24(fixturesPages),0xfa,0x60,
  0xda,0xbb,0xbf,...le24(arrows),0xfa,0x60
 );
 add(local,Array(localBytes.length).fill(255),localBytes);
 add(0x8b96ed,[0xb9,0x37,0xf1],[0x20,...le16(local&65535)]);
 add(0x8b9d90,[0xb9,0xc7,0xf0],[0x20,...le16((local+8)&65535)]);
 add(0x8b9e2a,[0xbf,0xe3,0xf0,0x81],[0x22,...le24(pageRankCpu)]);
 add(0x8b9d7f,[0xc9,5,0],[0xc9,pages-1,0]);
 add(0x8b9a32,[0xc9,0x24,0],[0xc9,...le16(compiled.rounds+1)]);
 for(const a of [0x9cf8,0x9dba])add(0x8b0000|a,[0xc9,0x23,0],[0xc9,...le16(compiled.rounds)]);
 // All of the early-round state is usable for probes; the last-round
 // state transition is intentionally NOT patched yet, to avoid falsely
 // claiming the All Star/end-state logic has been replaced.
 for(const p of patches)if(p.before.some((v,i)=>out[p.at+i]!==v))throw Error('Megacopa: patch conflita em '+p.at.toString(16));
 for(const p of patches)out.set(p.after,p.at);
 out[0x7fd7]=12;
 out.set([255,255,0,0],0x7fdc);const check=out.reduce((s,b)=>(s+b)&65535,0);out.set([...le16(check^65535),...le16(check)],0x7fdc);
 return {rom:out,calendar,allocation:{start:begin,end:cursor},patches};
}
