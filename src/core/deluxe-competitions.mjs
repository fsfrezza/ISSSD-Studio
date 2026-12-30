import {validateCompetitionIntro} from './deluxe-competition-intro.mjs';
import {validateCompetitionPresentation} from './deluxe-competition-presentation.mjs';
import {validateCupBracketVisual} from './deluxe-cup-bracket-visual.mjs';
import {validateLeagueVisual} from './deluxe-league-visual.mjs';
import {validateCupGroupVisual} from './deluxe-cup-group-visual.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
import {deluxeTeamIdentity} from './deluxe-team-identity.mjs';

// These are project-only specifications until the competition runtime is adapted.
// They deliberately do not modify ROM bytes or the existing group/roster tables.
export const MEGACUP_SINGLE_ROUND=Object.freeze({format:'single-round',order:'random',secretFinal:false});
export const MEGACUP_DOUBLE_ROUND=Object.freeze({format:'double-round',order:'random',secretFinal:false});
export function megaCupSettings(changes){return changes.megaCup??MEGACUP_DOUBLE_ROUND;}
export function megaCupFormatSummary(changes){
 const teams=championshipTeams(changes).length,legs=megaCupSettings(changes).format==='single-round'?1:2;
 const rounds=(teams-1)*legs;
 return {teams,legs,rounds,matchesPerRound:teams/2,totalMatches:rounds*teams/2};
}
export function setMegaCupFormat(changes,format){
 if(!['single-round','double-round'].includes(format))throw Error('Liga Mundial: formato de competição inválido.');
 changes.megaCup={...(format==='single-round'?MEGACUP_SINGLE_ROUND:MEGACUP_DOUBLE_ROUND)};
 return changes.megaCup;
}
export function championshipTeams(changes){
 const s=changes.structure,slots=s?s.groups.flat():DELUXE_TEAMS.map((_,i)=>i);
 return slots.map(slot=>({id:deluxeTeamIdentity(slot,s).plusId,slot,name:s?.teams[slot]?.name??DELUXE_TEAMS[slot]}));
}
export function validateChampionshipPots(changes,pots=changes.championshipPots){
 if(pots===undefined)return;
 const valid=new Set(championshipTeams(changes).map(t=>t.id));
 if(!Array.isArray(pots)||pots.length!==4||pots.some(p=>!Array.isArray(p)||p.length!==8))throw Error('Copa do Mundo: são necessários quatro potes de oito equipes.');
 const ids=pots.flat();
 if(ids.some(id=>!Number.isInteger(id)||!valid.has(id)))throw Error('Copa do Mundo: equipe inexistente ou fora dos grupos regulares.');
 if(new Set(ids).size!==32)throw Error('Copa do Mundo: uma equipe não pode aparecer em mais de uma vaga.');
 return pots;
}
export function setChampionshipTeam(changes,pot,slot,id){
 const next=structuredClone(validateChampionshipPots(changes));
 if(!Number.isInteger(pot)||pot<0||pot>=4||!Number.isInteger(slot)||slot<0||slot>=8)throw Error('Copa do Mundo: vaga inválida.');
 const old=next[pot][slot];
 for(const p of next){const index=p.indexOf(id);if(index!==-1)p[index]=old;}
 next[pot][slot]=id;validateChampionshipPots(changes,next);
 changes.championshipPots=next;
 return next;
}
export function validateCompetitionSettings(changes){
 validateChampionshipPots(changes);
 validateCupGroupVisual(changes.cupGroupVisual);
 validateCupBracketVisual(changes.cupBracketVisual);
 validateCompetitionPresentation(changes.competitionVisuals);
 validateCompetitionIntro(changes.competitionIntro);
 validateLeagueVisual(changes.leagueVisual);
 const m=changes.megaCup;
 if(m!==undefined&&(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length!==3||!['single-round','double-round'].includes(m.format)||m.order!=='random'||m.secretFinal!==false))throw Error('Liga Mundial: formato de competição inválido.');
}
export function pendingCompetitionSettings(changes){
 return [...(changes.championshipPots?['Copa do Mundo (32 equipes e quatro potes)']:[]),...(changes.megaCup?['Liga Mundial ('+megaCupFormatSummary(changes).rounds+' rodadas, '+(megaCupSettings(changes).format==='single-round'?'turno único':'turno e returno')+')']:[])];
}

// Reference algorithms for the future SNES integration. Kept independent of
// the existing native tournament state until its RAM consumers are migrated.
function shuffle(values,random){
 const a=[...values];
 for(let i=a.length-1;i>0;i--){
  const r=random();if(!(r>=0&&r<1))throw Error('Sorteio: número aleatório inválido.');
  const j=Math.floor(r*(i+1));[a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
export function drawChampionshipGroups(changes,random=Math.random){
 const pots=validateChampionshipPots(changes);
 if(!pots)throw Error('Copa do Mundo: configure os quatro potes.');
 const rows=pots.map(p=>shuffle(p,random));
 return Array.from({length:8},(_,i)=>rows.map(p=>p[i]));
}
export function createMegaCupRounds(changes,random=Math.random){
 const slots=championshipTeams(changes).map(t=>t.slot*2);
 if(slots.length<2||slots.length%2)throw Error('Liga Mundial: quantidade par de equipes necessária.');
 // Circle method: one pairing per team per round, all pairs exactly once.
 // Shuffle team order as well as round order, with a seedable RNG for tests.
 const ring=shuffle(slots,random),rounds=[];
 for(let r=0;r<ring.length-1;r++){
  const matches=Array.from({length:ring.length/2},(_,i)=>{
   const a=ring[i],b=ring[ring.length-1-i];return (r+i)%2?[b,a]:[a,b];
  });
  rounds.push(matches);ring.splice(1,0,ring.pop());
 }
 const first=shuffle(rounds,random);
 return megaCupSettings(changes).format==='single-round'?first:[...first,...first.map(row=>row.map(([a,b])=>[b,a]))];
}
