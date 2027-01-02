import {LEAGUE_TABLE_SCREENS,LEAGUE_FADE_CALL,leagueRoundTiles,compileLeaguePalette,compileLeagueHeader} from './deluxe-league-visual.mjs';
// Experimental native integration for explicitly configured MegaCup.
// All patches are made on a copy and checked against base.
import {compileMegaCupSave} from './deluxe-megacup-save.mjs';
import {compileMegaCupEligibility} from './deluxe-megacup-eligibility.mjs';
import {compileExpandedMegaCupCalendar} from './deluxe-megacup-calendar.mjs';
import {compileMegaCupCalendarRuntime,planNativeMegaCupCalendar} from './deluxe-megacup-calendar-runtime.mjs';
import {compileMegaCupStandingsRoutine,compactMegaCupReadRoutine,planMegaCupCompactConsumers,MEGACUP_WRAM} from './deluxe-megacup-standings.mjs';
const le16=v=>[v&255,v>>>8&255],le24=v=>[...le16(v),v>>>16&255];
const cpu=at=>0x800000|((at>>>15)<<16)|0x8000|(at&32767);
const pc=address=>((address>>>16)&127)*32768+(address&32767);
function reserveBank(out,size){
 for(let at=0x200000;at+size<=out.length;at+=16){
  if(at>=0x380000&&at<0x3a0000){at=0x3a0000-16;continue;} // ZSNES SRAM banks F0-F3
  if((at&32767)+size>32768){at=(at|32767)-15;continue;}
  if(out.subarray(at,at+size).every(v=>v===255))return at;
 }
 throw Error('Megacopa: espaço para o protótipo indisponível.');
}
export function stageMegaCupPrototype(input,base,changes,romSpace){
 const calendar=compileExpandedMegaCupCalendar(changes),n=calendar.teams.length,pages=n/6;
 if(!Number.isInteger(pages))throw Error('Megacopa: a paginação atual exige grupos completos de seis.');
 const out=new Uint8Array(0x400000).fill(255);out.set(input);
 const begin=romSpace?.take('Megacopa',0x2000,16)??reserveBank(out,0x2000);let cursor=begin;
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
 const eligible=compileMegaCupEligibility(calendar.teams,cpu(cursor));write(eligible.table);const eligibleCpu=write(eligible.code);
 const patches=[...planNativeMegaCupCalendar(base,compiled,{offsetCpu,pairCpu,byteCpu,byte8Cpu}),...planMegaCupCompactConsumers(base,readers)];
 const add=(address,before,after)=>{const at=pc(address);if(before.length!==after.length||before.some((v,i)=>base[at+i]!==v))throw Error('Megacopa: assinatura incompatível '+address.toString(16));patches.push({at,before:Uint8Array.from(before),after:Uint8Array.from(after)});};
 add(0x85ad5b,[0xa6,0x2c,0xa5,0x26],[0x5c,...le24(eligibleCpu)]);
 // Expanded battery continuation is opt-in with the existing password
 // save improvement. Only stage this on the exact existing battery hook.
 let saveCpu,loadCpu;
 const batteryAt=pc(0x8af205),batterySig=Uint8Array.of(0x22,0,0xce,0x86);
 if(batterySig.every((v,i)=>out[batteryAt+i]===v)){
  if([0x22,0x64,0xcb,0x86].some((v,i)=>base[batteryAt+i]!==v))throw Error('Megacopa: assinatura de bateria divergente.');
  const battery=compileMegaCupSave(calendar);saveCpu=write(battery.save);loadCpu=write(battery.load);
  patches.push({at:batteryAt,before:batterySig,after:Uint8Array.of(0x22,...le24(saveCpu))});
  add(0x8aeabb,[0x22,0x74,0xf6,0x83],[0x22,...le24(loadCpu)]);
 }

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
 // The native post-round dispatcher advances into its second-stage
 // state after round 34. Keep the ordinary round state until the
 // compiled calendar is exhausted, then take the native exit path
 // ($A2A8), bypassing the special-stage/All Star route.
 add(0x8ba29d,[0xc9,0x22,0,0x90,3,0xee,0x42,0x16],[0xc9,...le16(compiled.rounds),0x90,3,0x4c,0xa8,0xa2]);
 // Native WIN/LOSE formatter at $9EEA emits two digits. The caller
 // already supplies X=count and A=tile position; use the game's own
 // three-digit formatter one tile to the left. Rank keeps two digits.
 if(compiled.rounds>=100){
  const threeDigits=write(Uint8Array.of(0xa8,0x88,0xa9,0x83,0xd9,0x22,0xe4,0x94,0x85,0x6b));
  add(0x8b9eea,[0xa8,0xa9,0x83,0xd9,0x80,0xf6],[0x22,...le24(threeDigits),0x60,0xea]);
 }
 { // The text and name colors also apply to the original composition.
  const visualStart=romSpace?.take('Megacopa',0x1c00,16)??reserveBank(out,0x1c00);let visualCursor=visualStart;
  const visualWrite=data=>{const at=visualCursor;if(at+data.length>visualStart+0x1c00)throw Error('Liga Mundial: reserva visual excedida.');out.set(data,at);visualCursor+=data.length;return cpu(at);};
  const roundCpu=visualWrite(leagueRoundTiles(base,compiled.rounds)),paletteCpu=visualWrite(compileLeaguePalette(changes));
  for(const [scene,{call}] of Object.entries(LEAGUE_TABLE_SCREENS)){
   const hook=visualWrite(compileLeagueHeader(base,scene,compiled.rounds,roundCpu,paletteCpu,changes));
   add(call,LEAGUE_FADE_CALL,[0x22,...le24(hook)]);
  }
 }
 for(const p of patches)if(p.before.some((v,i)=>out[p.at+i]!==v))throw Error('Megacopa: patch conflita em '+p.at.toString(16));
 for(const p of patches)out.set(p.after,p.at);
 out[0x7fd7]=12;
 out.set([255,255,0,0],0x7fdc);const check=out.reduce((s,b)=>(s+b)&65535,0);out.set([...le16(check^65535),...le16(check)],0x7fdc);
 return {rom:out,calendar,hooks:{eligibleCpu,saveCpu,loadCpu},allocation:{start:begin,end:cursor},patches};
}
