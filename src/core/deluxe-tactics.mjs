import {decodePlusTacticalRecord,encodePlusTacticalRecord,PLUS_TACTICAL_ZONES} from './plus-tactics-record.mjs';
export {PLUS_TACTICAL_ZONES};
export const DELUXE_FORMATIONS=['4-5-1','4-4-2','4-3-3','4-2-4','3-5-2','3-4-3','3-3-4','3-2-5','2-5-3','2-4-4','2-3-5','5-4-1','5-3-2','5-2-3','1-5-4','1-4-5'];
const word=(b,p)=>b[p]|b[p+1]<<8,long=(b,p)=>word(b,p)|b[p+2]<<16,pc=c=>((c>>16&127)*32768)+(c&32767),cpu=p=>0x800000|((p>>15)<<16)|32768|(p&32767),w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255];
export function validateDeluxeTactics(value,count){
 if(value===undefined)return null;if(!value||value.schema!=='isssd-deluxe-tactics-v1'||value.version!==1||!value.sourceRecords||typeof value.sourceRecords!=='object'||Array.isArray(value.sourceRecords)||!value.teams||typeof value.teams!=='object'||Array.isArray(value.teams))throw Error('Táticas: modelo inválido');
 for(const[id,raw]of Object.entries(value.sourceRecords)){if(!/^\d+$/.test(id)||+id>=count||!Array.isArray(raw)||raw.length!==31||raw.some(v=>!Number.isInteger(v)||v<0||v>255)||raw[0]>15)throw Error('Táticas: registro inválido '+id);decodePlusTacticalRecord(Uint8Array.from(raw));}
 for(const id of Object.keys(value.teams))if(!/^\d+$/.test(id)||+id>=count)throw Error('Táticas: equipe inválida '+id);
 if(value.formations!==undefined){if(!value.formations||typeof value.formations!=='object'||Array.isArray(value.formations))throw Error('Táticas: formações inválidas');for(const [id,forms] of Object.entries(value.formations)){if(!/^\d+$/.test(id)||+id>=count||!forms||typeof forms!=='object'||Array.isArray(forms))throw Error('Táticas: equipe inválida');for(const [index,raw] of Object.entries(forms)){if(!/^\d+$/.test(index)||+index>15||!Array.isArray(raw)||raw.length!==31||raw[0]!==+index||raw.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Táticas: formação inválida');}}}return value;
}
// Saved Deluxe projects may contain native-representable placements outside the
// Plus editor's conventional class lanes, and AT players with attack bit set.
// Preserve these values instead of normalizing the user's saved tactics.
export function encodeDeluxeSavedTactics(raw,semantic={}){
 if(!Array.isArray(semantic.players))return encodePlusTacticalRecord(raw,semantic);
 const exceptional=[];
 const normalized=semantic.players.map(player=>{
  const zone=PLUS_TACTICAL_ZONES[player.className];
  const extendedMC=player.className==='MC'&&Number.isInteger(player.x)&&
   (player.x<zone.min||player.x>zone.max)&&player.x>=-40&&player.x<=40;
  const attackingAT=player.className==='AT'&&player.attack===true;
  if(extendedMC||attackingAT)exceptional.push({player,extendedMC,attackingAT});
  return {...player,...(extendedMC?{x:Math.max(zone.min,Math.min(zone.max,player.x))}:{}),
   ...(attackingAT?{attack:false}:{})};
 });
 const encoded=encodePlusTacticalRecord(raw,{...semantic,players:normalized});
 for(const {player,extendedMC,attackingAT} of exceptional){
  const index=player.index;
  if(extendedMC)encoded[1+index*2]=player.x&255;
  if(attackingAT)encoded[21+index]|=0x04;
 }
 return encoded;
}
function nativeRecord(base,source){const pointer=word(base,0x5ef48+source*2);if(pointer<32768)throw Error('Táticas: ponteiro nativo inválido');return base.slice(0x58000+(pointer&32767),0x58000+(pointer&32767)+31);}
export function deluxeTacticalRecord(base,project,team){const structure=project.changes.structure,count=structure?.teams.length??36;if(!Number.isInteger(team)||team<0||team>=count)throw Error('Equipe tática inválida');const model=validateDeluxeTactics(project.changes.tactics,count),raw=model?.sourceRecords[team]?Uint8Array.from(model.sourceRecords[team]):nativeRecord(base,structure?.teams[team].sourceTeam??team);return encodeDeluxeSavedTactics(raw,model?.teams[team]??{});}
export function createDeluxeTactics(base,project){const n=project.changes.structure?.teams.length??36;const records=Object.fromEntries(Array.from({length:n},(_,team)=>[team,Array.from(deluxeTacticalRecord(base,project,team))]));return {schema:'isssd-deluxe-tactics-v1',version:1,sourceRecords:records,teams:{}};}
export function setDeluxeTeamTactics(base,project,team,state){
 const count=project.changes.structure?.teams.length??36;if(!Number.isInteger(team)||team<0||team>=count)throw Error('Equipe tática inválida');const next=structuredClone(project);next.changes.tactics??=createDeluxeTactics(base,project);const model=next.changes.tactics,raw=model.sourceRecords[team]?Uint8Array.from(model.sourceRecords[team]):nativeRecord(base,project.changes.structure?.teams[team].sourceTeam??team);const original=decodePlusTacticalRecord(raw),changed=p=>['x','y','className','attack'].some(k=>p[k]!==original.players[p.index][k]),encoded=encodeDeluxeSavedTactics(raw,{...state,players:state.players.filter(changed)});model.sourceRecords[team]??=Array.from(raw);model.teams[team]={formationIndex:encoded[0],players:decodePlusTacticalRecord(encoded).players.filter(changed).map(({index,x,y,className,attack})=>({index,x,y,className,attack}))};return next;
}
export function deluxeFormationPreset(raw,index){if(!Number.isInteger(index)||index<0||index>15)throw Error('Formação inválida');const counts=DELUXE_FORMATIONS[index].split('-').map(Number),players=[];for(let line=0;line<3;line++){const className=['DF','MC','AT'][line],n=counts[line];for(let i=0;i<n;i++)players.push({index:players.length,x:PLUS_TACTICAL_ZONES[className].base,y:n===1?0:Math.round(-30+i*60/(n-1)),className,attack:false});}return decodePlusTacticalRecord(encodePlusTacticalRecord(raw,{formationIndex:index,players}));}
export function deluxeFormationRecord(base,project,team,index){
 if(!Number.isInteger(index)||index<0||index>15)throw Error('Formação inválida');const initial=deluxeTacticalRecord(base,project,team);if(initial[0]===index)return initial;
 const saved=project.changes.tactics?.formations?.[team]?.[index];if(saved)return Uint8Array.from(saved);
 const source=project.changes.tactics?.sourceRecords?.[team];if(source?.[0]===index)return Uint8Array.from(source);
 return Uint8Array.from([index,...base.slice(0x10134+index*20,0x10134+index*20+20),...base.slice(0x10074+index*10,0x10074+index*10+10)]);
}
export function setDeluxeFormation(base,project,team,index,state){
 const raw=deluxeFormationRecord(base,project,team,index),original=decodePlusTacticalRecord(raw),encoded=encodeDeluxeSavedTactics(raw,{...state,formationIndex:index,players:state.players.filter(p=>['x','y','className','attack'].some(k=>p[k]!==original.players[p.index][k]))});
 if(deluxeTacticalRecord(base,project,team)[0]===index)return setDeluxeTeamTactics(base,project,team,decodePlusTacticalRecord(encoded));
 const next=structuredClone(project);next.changes.tactics??=createDeluxeTactics(base,project);const forms=next.changes.tactics.formations??={};(forms[team]??={})[index]=Array.from(encoded);return next;
}
export function selectDeluxeInitialFormation(base,project,team,index){
 const previous=deluxeTacticalRecord(base,project,team),target=deluxeFormationRecord(base,project,team,index),next=setDeluxeTeamTactics(base,project,team,decodePlusTacticalRecord(target));
 const forms=next.changes.tactics.formations??={};(forms[team]??={})[previous[0]]=Array.from(previous);delete forms[team][index];return next;
}
export function restoreDeluxeFormation(base,project,team,index){const next=structuredClone(project),model=next.changes.tactics;if(!model)return next;const initial=deluxeTacticalRecord(base,project,team);if(initial[0]!==index){if(model.formations?.[team])delete model.formations[team][index];return next;}const raw=model.sourceRecords[team]?Uint8Array.from(model.sourceRecords[team]):nativeRecord(base,project.changes.structure?.teams[team].sourceTeam??team);if(raw[0]===index){delete model.teams[team];return next;}const original=Uint8Array.from([index,...base.slice(0x10134+index*20,0x10134+index*20+20),...base.slice(0x10074+index*10,0x10074+index*10+10)]);return setDeluxeTeamTactics(base,next,team,decodePlusTacticalRecord(original));}
export function moveDeluxeTacticalPlayers(state,indices,dx,dy){if(!Number.isInteger(dx)||!Number.isInteger(dy))throw Error('Deslocamento inválido');const next=structuredClone(state),selected=next.players.filter(p=>indices.includes(p.index));if(!selected.length)return next;const mx=Math.max(Math.max(...selected.map(p=>PLUS_TACTICAL_ZONES[p.className].min-p.x)),Math.min(dx,Math.min(...selected.map(p=>PLUS_TACTICAL_ZONES[p.className].max-p.x)))),my=Math.max(Math.max(...selected.map(p=>-39-p.y)),Math.min(dy,Math.min(...selected.map(p=>39-p.y))));selected.forEach(p=>{p.x+=mx;p.y+=my;});return next;}
export function extractReferenceTactics(reference,structure){
 if(reference.length!==0x400000)throw Error('Táticas de referência exigem 4 MB');const table=pc(long(reference,0x2aa89)),records={};structure.teams.forEach((t,slot)=>{const id=t.plusId;if(!Number.isInteger(id)||id<0||id>=60)throw Error('Identidade Plus ausente');const ptr=word(reference,table+id*2),bank=reference[0x200100+id*2],at=pc(bank<<16|ptr);if(ptr<32768||![0x8b,0xc0,0xc1,0xc2,0xc3,0xc4,0xc5,0xc6,0xc7,0xdd].includes(bank)||at+31>reference.length)throw Error('Registro tático de referência inválido');records[slot]=Array.from(reference.slice(at,at+31));});return validateDeluxeTactics({schema:'isssd-deluxe-tactics-v1',version:1,sourceRecords:records,teams:{}},structure.teams.length);
}
export function applyDeluxeTactics(input,base,project,romSpace){const value=project.changes.tactics,n=project.changes.structure?.teams.length??36;if(!validateDeluxeTactics(value,n))return input;
 const total=n+7,records=romSpace?.take('Táticas',total*32,2)??0x243000;
 const table=romSpace?.take('Táticas',total*2,2)??0x243900;
 const expand=records>=input.length||table>=input.length||Object.keys(value.formations??{}).length;
 const out=new Uint8Array(expand?0x400000:input.length).fill(255);
 out.set(input);if(expand)out[0x7fd7]=12;
 const recordBank=cpu(records)>>>16;
 const reserve=(at,data)=>{if(out.slice(at,at+data.length).some(v=>v!==255))throw Error('Táticas: reserva ocupada');out.set(data,at);};
 const pointers=new Uint8Array(total*2);for(let i=0;i<total;i++){const raw=i<n?deluxeTacticalRecord(base,project,i):nativeRecord(base,36+i-n);reserve(records+i*32,raw);pointers.set(w(cpu(records+i*32)),i*2);}reserve(table,pointers);
 for(const[at,pointerDp,bankDp]of[[0x2aa88,2,4],[0x2b160,0xc2,0xc4],[0x31934,0xc0,0xc2]]){const expected=[0xbf,0x48,0xef,0x8b,0x85,pointerDp,0xa9,0x8b,0,0x85,bankDp];if(expected.some((v,i)=>base[at+i]!==v))throw Error('Táticas: leitor Deluxe incompatível');out.set([0xbf,...l(cpu(table)),0x85,pointerDp,0xa9,recordBank,0,0x85,bankDp],at);}
 // All entries now share the same private bank, never a scratch bank overwritten by formationIndex*10.
 for(const at of[0x2aaac,0x2aac2]){const expected=[0x8b,0x54,0x7e,0x8b,0xab];if(expected.some((v,i)=>base[at+i]!==v))throw Error('Táticas: cópia nativa incompatível');out[at+3]=recordBank;}
 // Load all sixteen per-team formation rows into the native WRAM arrays before
 // AA7F installs the selected initial formation. 67 * 480 fits one LoROM bank.
 if(Object.keys(value.formations??{}).length){const bank=0x250000,ptrs=romSpace?.take('Formações',total*2,2)??0x257e00,helper=romSpace?.take('Formações',48,2)??0x257f00,pointers=new Uint8Array(total*2);for(let t=0;t<total;t++){const data=new Uint8Array(480);for(let f=0;f<16;f++){const raw=t<n?deluxeFormationRecord(base,project,t,f):Uint8Array.from([f,...base.slice(0x10134+f*20,0x10134+f*20+20),...base.slice(0x10074+f*10,0x10074+f*10+10)]);data.set(raw.slice(1,21),f*20);data.set(raw.slice(21),320+f*10);}reserve(bank+t*480,data);pointers.set(w(cpu(bank+t*480)),t*2);}reserve(ptrs,pointers);
  // Y = side*2, DB = $81. Preserve Y and DB across both native block moves.
  reserve(helper,Uint8Array.from([0x5a,0xbe,0xd9,0xd8,0xbd,0xa0,0,0xaa,0xbf,...l(cpu(ptrs)),0xaa,0xb9,0xe5,0xd8,0xa8,0xa9,0x3f,1,0x8b,0x54,0x7e,0xca,0xab,0x7a,0x5a,0xb9,0xe9,0xd8,0xa8,0xa9,0x9f,0,0x8b,0x54,0x7e,0xca,0xab,0x7a,0x5c,0x7f,0xaa,0x85]));
  const site=0x2aa79;if([0x22,0x7f,0xaa,0x85].some((v,i)=>out[site+i]!==v))throw Error('Táticas: carregador incompatível');out.set([0x22,...l(cpu(helper))],site);
 }
 return out;
}
