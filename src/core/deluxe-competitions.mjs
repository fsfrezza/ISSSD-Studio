import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
import {deluxeTeamIdentity} from './deluxe-team-identity.mjs';

// These are project-only specifications until the competition runtime is adapted.
// They deliberately do not modify ROM bytes or the existing group/roster tables.
export const MEGACUP_SINGLE_ROUND=Object.freeze({format:'single-round',order:'random',secretFinal:false});
export function championshipTeams(changes){
 const s=changes.structure,slots=s?s.groups.flat():DELUXE_TEAMS.map((_,i)=>i);
 return slots.map(slot=>({id:deluxeTeamIdentity(slot,s).plusId,slot,name:s?.teams[slot]?.name??DELUXE_TEAMS[slot]}));
}
export function validateChampionshipPots(changes,pots=changes.championshipPots){
 if(pots===undefined)return;
 const valid=new Set(championshipTeams(changes).map(t=>t.id));
 if(!Array.isArray(pots)||pots.length!==4||pots.some(p=>!Array.isArray(p)||p.length!==8))throw Error('Campeonato: são necessários quatro potes de oito equipes.');
 const ids=pots.flat();
 if(ids.some(id=>!Number.isInteger(id)||!valid.has(id)))throw Error('Campeonato: equipe inexistente ou fora dos grupos regulares.');
 if(new Set(ids).size!==32)throw Error('Campeonato: uma equipe não pode aparecer em mais de uma vaga.');
 return pots;
}
export function setChampionshipTeam(changes,pot,slot,id){
 const next=structuredClone(validateChampionshipPots(changes));
 if(!Number.isInteger(pot)||pot<0||pot>=4||!Number.isInteger(slot)||slot<0||slot>=8)throw Error('Campeonato: vaga inválida.');
 const old=next[pot][slot];
 for(const p of next){const index=p.indexOf(id);if(index!==-1)p[index]=old;}
 next[pot][slot]=id;validateChampionshipPots(changes,next);
 changes.championshipPots=next;
 return next;
}
export function validateCompetitionSettings(changes){
 validateChampionshipPots(changes);
 const m=changes.megaCup;
 if(m!==undefined&&(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length!==3||Object.entries(MEGACUP_SINGLE_ROUND).some(([k,v])=>m[k]!==v)))throw Error('Megacopa: formato de competição inválido.');
}
export function pendingCompetitionSettings(changes){
 return [...(changes.championshipPots?['Campeonato (32 equipes e quatro potes)']:[]),...(changes.megaCup?['Megacopa (turno único)']:[])];
}
