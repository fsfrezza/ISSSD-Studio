const letters=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'');
const valid=value=>typeof value==='string'&&/^[A-Z]{3}$/.test(value);
export function automaticTeamAbbreviation(name){return letters(name).slice(0,3).padEnd(3,'X');}
export function deluxeTeamAbbreviation(team){
 return valid(team.abbreviation)?team.abbreviation:automaticTeamAbbreviation(team.name);
}
// The 36 native slots have no structure team records. Store only explicit
// overrides here; expanded projects keep the existing per-team field.
export function validateNativeTeamAbbreviations(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([slot,tag])=>!/^(?:[0-9]|[12][0-9]|3[0-5])$/.test(slot)||!valid(tag)))throw Error('Siglas das equipes: use exatamente três letras de A a Z.');
}
export function explicitTeamAbbreviation(changes,slot){
 return changes.structure?.teams[slot]?.abbreviation||changes.teamAbbreviations?.[slot]||'';
}
export function setTeamAbbreviation(changes,slot,value){
 if(!Number.isInteger(slot)||slot<0||slot>=(changes.structure?.teams.length??36))throw Error('Equipe inválida.');
 if(value!==''&&!valid(value))throw Error('A sigla deve conter exatamente três letras.');
 const team=changes.structure?.teams[slot];
 if(team){if(value)team.abbreviation=value;else delete team.abbreviation;}
 else if(value)(changes.teamAbbreviations??={})[slot]=value;
 if((team||!value)&&changes.teamAbbreviations){delete changes.teamAbbreviations[slot];if(!Object.keys(changes.teamAbbreviations).length)delete changes.teamAbbreviations;}
}
// Migrate only explicit native overrides upon expansion. Never materialize
// an automatic abbreviation: changing the name must update the fallback.
export function ensureDeluxeTeamAbbreviations(project){
 const changes=project.changes;
 validateNativeTeamAbbreviations(changes.teamAbbreviations);
 if(changes.structure&&changes.teamAbbreviations){
  for(const [slot,tag] of Object.entries(changes.teamAbbreviations))if(!changes.structure.teams[slot].abbreviation)changes.structure.teams[slot].abbreviation=tag;
  delete changes.teamAbbreviations;
 }
 return project;
}
export function preserveNativeTeamAbbreviations(changes){
 if(!changes.structure)return;
 for(let i=0;i<36;i++){const value=explicitTeamAbbreviation(changes,i);if(value)(changes.teamAbbreviations??={})[i]=value;}
}
