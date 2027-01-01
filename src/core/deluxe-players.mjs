import {structureActive,expandedPlayerOffsets} from './deluxe-structure.mjs';
import {decodePlayerRecord,writeSkill,writeNaturalPosition,writeJersey} from './plus-player.mjs';
import {encodeTallMenuChar,decodeFixedPlayerName,encodeFixedPlayerName} from './plus-player-name.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
export {DELUXE_TEAMS};
export const PLAYER_SKILLS={acceleration:'Arranque',speed:'Rapidez',shot:'Chute',curve:'Efeito',balance:'Firmeza',intelligence:'Inteligência',dribbling:'Drible',jump:'Pulo',energy:'Resistência'};
export const PLAYER_POSITIONS=['Sem posição','Goleiro','Defensor','Defensor / Meio-campista','Meio-campista','Meio-campista / Atacante','Atacante'];
export function deluxePlayerOffsets(base,team,player){
 if(structureActive(base))return expandedPlayerOffsets(base,team,player);
 if(!Number.isInteger(team)||team<0||team>=36||!Number.isInteger(player)||player<0||player>=20)throw Error('Jogador fora dos 36 elencos regulares');
 const ptr=base[0x38138+team*2]|base[0x38139+team*2]<<8;
 if(ptr!==0x818e+team*160)throw Error('Tabela de nomes Deluxe incompatível');
 return {record:0x50000+(team*20+player)*7,name:0x30000+ptr+player*8};
}
export function readDeluxePlayer(base,team,player,edits={}){
 const at=deluxePlayerOffsets(base,team,player),raw=base.slice(at.record,at.record+7),record=decodePlayerRecord(raw),edit=edits[team+':'+player]??{};
 const skills=Object.fromEntries(Object.keys(PLAYER_SKILLS).map(k=>[k,edit.skills?.[k]??record[k]+1]));
 return {team,player,isGoalkeeper:player===0||player===11,name:edit.name??decodeFixedPlayerName(base.slice(at.name,at.name+8)).trim(),jersey:edit.jersey??record.jersey,naturalPosition:edit.naturalPosition??record.naturalPosition,skills,appearanceRaw:record.appearanceRaw};
}
function object(v,label){if(!v||typeof v!=='object'||Array.isArray(v))throw Error(label+': objeto inválido');return v;}
export function applyDeluxePlayers(out,base,edits,longNames=false){
 if(edits===undefined)return out;object(edits,'Jogadores');const writes=[],teams=new Set();
 for(const [id,edit]of Object.entries(edits)){
  if(!/^(?:[0-9]|[1-4][0-9]|5[0-9]):(?:[0-9]|1[0-9])$/.test(id))throw Error('Identificador de jogador inválido');
  object(edit,'Jogador');if(Object.keys(edit).some(k=>!['name','jersey','naturalPosition','skills','appearance'].includes(k)))throw Error('Campo de jogador não suportado');
  const [team,player]=id.split(':').map(Number),at=deluxePlayerOffsets(base,team,player),raw=base.slice(at.record,at.record+7);teams.add(team);
  if(edit.name!==undefined){if(typeof edit.name!=='string'||!edit.name.trim())throw Error('Nome de jogador vazio ou inválido');const original=decodeFixedPlayerName(base.slice(at.name,at.name+8)).trim();if(edit.name!==original){
   const label=edit.name.trim().replace(/['‘`´]/g,'’');
   if(longNames){
    if([...label].length>12)throw Error('Nome do jogador: até 12 caracteres');
    Array.from(label,encodeTallMenuChar);
   }
   writes.push([at.name,encodeFixedPlayerName(centerDeluxePlayerName(longNames?label.slice(0,8):label))]);
  }}
  if(edit.skills!==undefined){object(edit.skills,'Atributos');for(const [k,v]of Object.entries(edit.skills)){if(!Object.hasOwn(PLAYER_SKILLS,k))throw Error('Atributo desconhecido');writeSkill(raw,k,v);}}
  if(edit.naturalPosition!==undefined){const goalkeeper=player===0||player===11;if(goalkeeper&&edit.naturalPosition!==1)throw Error('A posição do goleiro é fixa');if(!goalkeeper&&edit.naturalPosition===1)throw Error('Jogadores de linha não podem virar goleiros');writeNaturalPosition(raw,edit.naturalPosition);}
  if(edit.jersey!==undefined){if(!Number.isInteger(edit.jersey)||edit.jersey<1||edit.jersey>99)throw Error('Número da camisa: use 1 a 99');if(edit.jersey<=20)writeJersey(raw,edit.jersey);else raw[5]=edit.jersey-1;}
  if(edit.appearance!==undefined){const a=object(edit.appearance,'Aparência');if(Object.keys(a).some(k=>!['hair','palette','colors'].includes(k))||!Number.isInteger(a.hair)||a.hair<0||a.hair>15||![0,1].includes(a.palette))throw Error('Aparência: escolha um tipo de 0 a 15 e conjunto 0 ou 1');if(a.colors!==undefined&&(!(player===0||player===11)||!Array.isArray(a.colors)||a.colors.length!==11||a.colors.some(v=>!Number.isInteger(v)||v<0||v>32767)))throw Error('Cores individuais: paleta de goleiro inválida');if((player===0||player===11)&&a.hair!==0)throw Error('Goleiro usa cabelo integrado ao desenho');raw[6]=(raw[6]&224)|(a.palette<<4)|a.hair;}
  writes.push([at.record,raw]);
 }
 for(const team of teams){const nums=Array.from({length:20},(_,p)=>readDeluxePlayer(base,team,p,edits).jersey);if(nums.some(v=>!Number.isInteger(v)||v<1||v>99)||new Set(nums).size!==20)throw Error('Os números da equipe devem conter 1 a 99, sem repetição');}
 for(const [at,bytes]of writes)out.set(bytes,at);return out;
}
export function planDeluxeJerseySwap(base,edits,team,player,jersey){
 if(!Number.isInteger(jersey)||jersey<1||jersey>99)throw Error('Número deve ser de 1 a 99');const current=readDeluxePlayer(base,team,player,edits),other=Array.from({length:20},(_,p)=>readDeluxePlayer(base,team,p,edits)).find(p=>p.player!==player&&p.jersey===jersey);
 const result=structuredClone(edits);(result[team+':'+player]??={}).jersey=jersey;if(other)(result[team+':'+other.player]??={}).jersey=current.jersey;return result;
}

function centerDeluxePlayerName(value){const text=String(value).replace(/['‘`´]/g,'’').trim();if([...text].length>8)throw Error('Nome do jogador: até oito caracteres');return ' '.repeat(Math.floor((8-text.length)/2))+text;}

export function applyDeluxePlayerAppearance(out,base,edits={}){for(const[id,e]of Object.entries(edits)){if(!e.appearance)continue;const[t,p]=id.split(':').map(Number),at=deluxePlayerOffsets(base,t,p).record+6;out[at]=(out[at]&224)|(e.appearance.palette<<4)|e.appearance.hair;}return out;}
