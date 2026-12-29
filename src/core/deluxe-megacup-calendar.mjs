import {championshipTeams,megaCupFormatSummary} from './deluxe-competitions.mjs';

// The native fixture table stores each pair as two one-byte runtime team IDs
// (project slot * 2). The round-order table stores zero-based round indices.
// The native tables are only read here; activation requires migrating their
// consumers and the competition state in WRAM, not simply writing bigger data.
export const NATIVE_MEGACUP_CALENDAR=Object.freeze({
 fixtureOffset:0x5e944,orderOffset:0x5ee30,teams:36,rounds:35,orders:8
});
export const MEGACUP_ORDER_COUNT=8;
function assertPermutation(values,expected,label){
 if(values.length!==expected.length||new Set(values).size!==expected.length||values.some(v=>!expected.includes(v)))throw Error('Megacopa: '+label+' inválido.');
}
export function validateMegaCupCalendar({teams,fixtures,orders,legs=1}){
 const n=teams.length,roundCount=n-1;
 if(legs!==1&&legs!==2)throw Error('Megacopa: quantidade de turnos inválida.');
 if(n<2||n%2||new Set(teams).size!==n||teams.some(id=>!Number.isInteger(id)||id<0||id>254||id%2))throw Error('Megacopa: IDs de equipes inválidos.');
 if(fixtures.length!==n*roundCount||orders.length!==roundCount*8)throw Error('Megacopa: dimensões do calendário inválidas.');
 const pairs=new Set();
 for(let r=0;r<roundCount;r++){
  const row=Array.from(fixtures.subarray(r*n,(r+1)*n));
  assertPermutation(row,teams,'rodada '+(r+1));
  for(let j=0;j<n;j+=2){
   const a=row[j],b=row[j+1],key=Math.min(a,b)*256+Math.max(a,b);
   if(pairs.has(key))throw Error('Megacopa: confronto repetido.');
   pairs.add(key);
  }
 }
 const indices=Array.from({length:roundCount},(_,i)=>i);
 for(let i=0;i<8;i++)assertPermutation(Array.from(orders.subarray(i*roundCount,(i+1)*roundCount)),indices,'ordem '+i);
 return true;
}
export function readNativeMegaCupCalendar(rom){
 const {fixtureOffset,orderOffset,teams,rounds,orders}=NATIVE_MEGACUP_CALENDAR;
 const result={legs:2,teams:Array.from({length:teams},(_,i)=>i*2),fixtures:rom.slice(fixtureOffset,fixtureOffset+teams*rounds),orders:rom.slice(orderOffset,orderOffset+rounds*orders)};
 validateMegaCupCalendar(result);return result;
}
// A fixed, repeatable fixture table plus independently shuffled round orders.
// At tournament start game RNG can select one of these eight order rows,
// matching the native calendar selection mechanism. A fresh per-tournament
// shuffle of all rounds remains a separate runtime enhancement.
export function compileExpandedMegaCupCalendar(changes,seed=0x49535344){
 const teams=championshipTeams(changes).map(t=>t.slot*2).sort((a,b)=>a-b);
 const n=teams.length,{legs}=megaCupFormatSummary(changes),roundCount=n-1;
 if(n<2||n>60||n%2)throw Error('Megacopa: quantidade par de equipes regulares entre 2 e 60 necessária para a estrutura atual.');
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Megacopa: semente inválida.');
 let state=seed>>>0;
 const shuffled=values=>{
  const a=[...values];
  for(let i=a.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=Math.floor(state/2**32*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
 };
 const ring=shuffled(teams),fixtures=new Uint8Array(n*roundCount),orders=new Uint8Array(roundCount*MEGACUP_ORDER_COUNT);
 // Each first-leg pair appears exactly once; return-leg lookup reverses it.
 for(let r=0;r<roundCount;r++){
  for(let j=0;j<n/2;j++){
   const a=ring[j],b=ring[n-1-j];fixtures.set((r+j)%2?[b,a]:[a,b],r*n+j*2);
  }
  ring.splice(1,0,ring.pop());
 }
 const indices=Array.from({length:roundCount},(_,i)=>i);
 for(let i=0;i<8;i++)orders.set(shuffled(indices),i*roundCount);
 const result={teams,fixtures,orders,legs};validateMegaCupCalendar(result);return result;
}
export function megaCupScheduledMatch(calendar,order,round,team){
 const n=calendar.teams.length,perLeg=n-1,legs=calendar.legs??1;
 if(!Number.isInteger(order)||order<0||order>=MEGACUP_ORDER_COUNT||!Number.isInteger(round)||round<0||round>=perLeg*legs||!calendar.teams.includes(team))throw Error('Megacopa: consulta fora do calendário.');
 const offset=calendar.orders[order*perLeg+round%perLeg]*n;
 const position=calendar.fixtures.subarray(offset,offset+n).indexOf(team);
 if(position<0)throw Error('Megacopa: equipe ausente da rodada.');
 const start=offset+(position&~1),pair=[calendar.fixtures[start],calendar.fixtures[start+1]];
 return round>=perLeg?pair.reverse():pair;
}
export function megaCupScheduledOpponent(calendar,order,round,team){
 return megaCupScheduledMatch(calendar,order,round,team).find(id=>id!==team);
}
