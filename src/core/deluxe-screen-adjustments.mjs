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
export function migrateScreenAdjustments(changes){
 validateScreenAdjustments(changes.screenAdjustments);
 const states=Object.fromEntries(Object.keys(SCREEN_ADJUSTMENTS).map(key=>[key,{...screenAdjustmentState(changes,key)}]));
 changes.screenAdjustments=states;
 for(const layout of [changes.selectionLayout,changes.selectionLayoutApplied])if(layout)for(const key of Object.keys(MIXED_SCREEN_OPTIONS))delete layout[key];
 return changes;
}
