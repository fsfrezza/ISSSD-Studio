// Independent screen patches. Legacy selection-layout options are read only
// to migrate the previous applied and pending states losslessly.
import {MIXED_SCREEN_OPTIONS,mixedScreenEnabled} from './deluxe-selection-runtime.mjs';

export const SCREEN_ADJUSTMENTS=Object.freeze({
 prematchCursors:{panel:'pre-match',label:'Setas animadas e confirmação na pré-partida'},
 handicapHeader:{panel:'handicap',label:'Cabeçalho e moldura da tela Vantagem',structure:true},
 statisticsLayout:{panel:'match-statistics',label:'Siglas e colunas das estatísticas',structure:true},
 teamAbbreviations:{panel:'scoreboard',label:'Siglas no placar e nos nomes compactos',structure:true},
 extraTimeLabels:{panel:'match-statistics',label:'Histórico de gols: rótulos 1P e 2P na prorrogação',structure:true},
 introFlags:{panel:'match-intro',label:'Bandeiras ampliadas na apresentação',structure:true},
});
export function screenAdjustmentState(changes,key){
 if(!Object.hasOwn(SCREEN_ADJUSTMENTS,key))throw Error('Ajuste de tela desconhecido.');
 const current=changes.screenAdjustments?.[key];
 if(current)return current;
 const enabled=mixedScreenEnabled(changes.selectionLayoutApplied,key);
 return {enabled,draft:typeof changes.selectionLayout?.[key]==='boolean'?changes.selectionLayout[key]:enabled};
}
export const screenAdjustmentEnabled=(changes,key)=>screenAdjustmentState(changes,key).enabled;
export function validateScreenAdjustments(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([key,state])=>!Object.hasOwn(SCREEN_ADJUSTMENTS,key)||!state||typeof state!=='object'||Array.isArray(state)||Object.keys(state).some(k=>!['enabled','draft'].includes(k))||typeof state.enabled!=='boolean'||typeof state.draft!=='boolean'))throw Error('Ajustes das telas inválidos.');
}
// Older local Editor builds used screenOptions for the same independent patches.
// Only translate known keys and boolean state representations. Leave unknown
// content intact so a project can be opened/saved without losing its settings.
export function readLegacyScreenOptions(value,appliedValue){
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const result={};
 if(value!==undefined&&!object(value))throw Error('screenOptions: formato legado inválido.');
 if(appliedValue!==undefined&&!object(appliedValue))throw Error('screenOptionsApplied: formato legado inválido.');
 const fail=key=>{throw Error('screenOptions: opção legada não reconhecida ('+key+'). Envie o projeto ou o conteúdo de screenOptions para migração; nenhum dado foi excluído.');};
 const known=key=>Object.hasOwn(SCREEN_ADJUSTMENTS,key);
 const assign=(key,field,v)=>{if(!known(key)||typeof v!=='boolean')fail(key+'.'+field);const old=result[key]?.[field];if(old!==undefined&&old!==v)fail(key+'.'+field);(result[key]??={})[field]=v;};
 for(const [key,state] of Object.entries(value??{})){
  if(['draft','applied','enabled'].includes(key)&&object(state)){
   for(const [name,v] of Object.entries(state))assign(name,key==='draft'?'draft':'enabled',v);
  }else if(known(key)){
   if(typeof state==='boolean'){if(appliedValue===undefined)assign(key,'enabled',state);assign(key,'draft',state);}
   else if(object(state)&&Object.keys(state).length&&Object.keys(state).every(k=>['draft','enabled','applied'].includes(k))){
    if(typeof state.enabled==='boolean'&&typeof state.applied==='boolean'&&state.enabled!==state.applied)fail(key+'.enabled/applied');
    for(const [field,v] of Object.entries(state))assign(key,field==='draft'?'draft':'enabled',v);
   }else fail(key);
  }else fail(key);
 }
 for(const [key,state] of Object.entries(appliedValue??{}))assign(key,'enabled',state);
 return result;
}
export function migrateScreenAdjustments(changes,{strictLegacy=false}={}){
 validateScreenAdjustments(changes.screenAdjustments);
 let legacy={},legacyValid=true;
 try{legacy=readLegacyScreenOptions(changes.screenOptions,changes.screenOptionsApplied);}catch(error){if(strictLegacy)throw error;legacyValid=false;}
 const states=Object.fromEntries(Object.keys(SCREEN_ADJUSTMENTS).map(key=>{
  const current=screenAdjustmentState(changes,key),old=legacy[key];
  // Earlier migration filled all six defaults without inspecting screenOptions.
  // Explicit values from the older workspace take priority on this one migration.
  const enabled=old?.enabled??current.enabled,draft=old?.draft??(changes.screenOptionsApplied!==undefined&&changes.screenAdjustments?.[key]?current.draft:(old?.enabled??current.draft));
  return [key,{enabled,draft}];
 }));
 if(legacyValid){delete changes.screenOptions;delete changes.screenOptionsApplied;}
 changes.screenAdjustments=states;
 for(const layout of [changes.selectionLayout,changes.selectionLayoutApplied])if(layout)for(const key of Object.keys(MIXED_SCREEN_OPTIONS))delete layout[key];
 return changes;
}
