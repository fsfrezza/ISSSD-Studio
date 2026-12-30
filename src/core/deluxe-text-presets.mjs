import {HANDICAP_LABELS} from './deluxe-handicap-labels.mjs';
import {BUTTON_LABELS} from './deluxe-button-labels.mjs';
import {DELUXE_SCREEN_EDITORS} from './deluxe-screen-scenes.mjs';
import {PREMATCH_GRAPHIC_LABELS,DELUXE_PREMATCH_PORTUGUESE} from './deluxe-prematch-labels.mjs';
import {PLUS_STRATEGY_TEXTS,readPlusStrategyText} from './plus-strategy-text.mjs';
import {NATIVE_SCREEN_TEXT_FIELDS,CURSOR_HELP_FIELDS,readNativeField,readCursorHelp} from './deluxe-native-fields.mjs';
import {DELUXE_MENU_SECTIONS,RULES_GRAPHIC_PORTUGUESE,rulesUseGraphicText} from './deluxe-menu-text.mjs';
import {DELUXE_PORTUGUESE_MENUS} from './deluxe-portuguese-menu.mjs';
import {MATCH_ANNOUNCEMENTS} from './match-announcement-fields.mjs';
import {TRAINING_HUD_FIELDS,MATCH_STATISTICS_FIELDS} from './deluxe-match-texts.mjs';
import {PLUS_MAIN_MENU_IDS,PLUS_MAIN_MENU_ORIGINAL} from './deluxe-main-menu.mjs';
import {TITLE_TEXT_FIELDS,readTitleText} from './deluxe-title-screen.mjs';
export const NATIVE_PORTUGUESE={SELECT:'ELEJA',ASSIGNMENTS:'MARCACOES',TACTICS:'TATICAS',ADJUST:'AJUSTE',STRATEGY:'TATICA',DISPLAY:'EXIBIR',NONE:'NAO',DISPLAYS:'MOSTRAR',ONLY:'SO',NUMBER:'NUMERO',OF:'DE',STRATEGIES:'TATICAS',SNOW:'NEVE',FINE:'BOM',RAIN:'CHUV'};
export const MENU_PORTUGUESE={openGame:'AMISTOSO',scenario:'CENARIOS',championship:'COPA DO MUNDO',penalty:'PENAIS',cup:'LIGA MUNDIAL',training:'TREINOS',password:'SENHA',options:'OPCOES'};
const stats={shots:'CHUTES',freeKicks:'FALTAS',cornerKicks:'ESCANTEIOS',penaltyKicks:'PÊNALTIS',yellowCards:'AMARELOS',redCards:'VERMELHOS',offsides:'IMPEDIMENTOS',ownGoal:'G CONTRA',firstHalf:'1T',secondHalf:'2T'};
export const TEXT_TAB_SCOPES=['texts','nativeTexts','menuTexts','trainingHud','matchAnnouncements','matchStatistics','preMatchLabels','handicapLabels','buttonLabels'];
export function isOriginalText(changes,field){return (field.path.reduce((value,key)=>value?.[key],changes)??field.original)===field.original;}
export function textPresetFields(base,changes){const out=[];const add=(scope,key,original,portuguese,path)=>out.push({scope,key,original,portuguese,path});
 for(const f of PLUS_STRATEGY_TEXTS)add('texts',f.id,readPlusStrategyText(base,f.id),f.ptBr,['strategyTexts',f.id]);
 for(const f of NATIVE_SCREEN_TEXT_FIELDS)add('nativeTexts',String(f.pc),readNativeField(base,f),NATIVE_PORTUGUESE[f.original],['nativeTexts',String(f.pc)]);
 for(const s of DELUXE_MENU_SECTIONS)for(const f of s.fields)add('menuTexts',s.id+'/'+f[0],f[1],s.id==='rules-native'&&rulesUseGraphicText(changes)?RULES_GRAPHIC_PORTUGUESE[f[0]]:DELUXE_PORTUGUESE_MENUS[s.id][f[0]],['menuTexts',s.id,f[0]]);
 for(const f of CURSOR_HELP_FIELDS)add('cursorHelp',f[0],readCursorHelp(base,f),f[2],['cursorHelp',f[0]]);
 for(const f of TRAINING_HUD_FIELDS)add('trainingHud',f[0],f[1],f[2],['trainingHud',f[0]]);
 for(const [id,en,pt]of MATCH_ANNOUNCEMENTS)add('matchAnnouncements',id,en,pt,['matchAnnouncements',id]);
 for(const f of MATCH_STATISTICS_FIELDS)add('matchStatistics',f[0],f[1],stats[f[0]],['matchStatistics',f[0]]);
 for(const id of PLUS_MAIN_MENU_IDS)add('mainMenu',id,PLUS_MAIN_MENU_ORIGINAL[id],MENU_PORTUGUESE[id],['mainMenu','texts',id]);
 for(const [id,original]of PREMATCH_GRAPHIC_LABELS)add('preMatchLabels',id,original,DELUXE_PREMATCH_PORTUGUESE[id],['preMatchLabels',id]);
 for(const [id,original,pt] of BUTTON_LABELS)add('buttonLabels',id,original,pt,['buttonLabels',id]);
 for(const [id,original,pt] of HANDICAP_LABELS)add('handicapLabels',id,original,pt,['handicapLabels',id]);
 for(const f of TITLE_TEXT_FIELDS)add('titleTexts',f.id,readTitleText(base,f),f.id==='copyright'?'@1995KONAMI DIREITOS RESERVADOS':'LICENCIADO NINTENDO',['titleScreen','texts',f.id]);
 return out;
}
// Only prune text containers touched by this preset, never required empty visual configuration objects.
function pruneTextPaths(changes,fields){for(const f of fields)for(let n=f.path.length-1;n>0;n--){const parent=f.path.slice(0,n-1).reduce((v,k)=>v?.[k],changes),key=f.path[n-1],value=parent?.[key];if(value&&typeof value==='object'&&!Array.isArray(value)&&!Object.keys(value).length)delete parent[key];}}
export function applyTextPreset(project,base,scope,mode){if(!['original','portuguese','portuguese-originals'].includes(mode))throw Error('Preset de texto inválido');const screen=DELUXE_SCREEN_EDITORS.find(s=>s.id===scope&&s.fieldIds);const fields=textPresetFields(base,project.changes).filter(f=>f.scope==='buttonLabels'&&DELUXE_SCREEN_EDITORS.some(s=>s.id===scope||s.section===scope||scope==='preMatchLabels')?true:screen?f.scope==='menuTexts'&&screen.fieldIds.includes(f.path.at(-1)):scope==='allTexts'?TEXT_TAB_SCOPES.includes(f.scope):f.scope===scope||scope==='handicap-native'&&f.scope==='handicapLabels'||f.scope==='menuTexts'&&scope===f.key.split('/')[0]);if(!fields.length)throw Error('Seção de texto desconhecida');const next=structuredClone(project);
 for(const f of fields){if(mode==='portuguese-originals'&&!isOriginalText(project.changes,f))continue;const value=mode==='original'?f.original:f.portuguese;if(typeof value!=='string')throw Error('Tradução não disponível: '+f.key);let parent=next.changes;for(const key of f.path.slice(0,-1))parent=parent[key]??={};const key=f.path.at(-1);if(value===f.original)delete parent[key];else parent[key]=value;}
 if(scope==='mainMenu'){if(mode==='portuguese'){next.changes.mainMenu??={texts:{}};next.changes.mainMenu.scale=95;}else if(mode==='original'&&next.changes.mainMenu)delete next.changes.mainMenu.scale;}
 if(['allTexts','stadium-native','stadium-screen','match-announcement'].includes(scope)){if(mode==='portuguese')next.changes.stadiumUnits='meters';else if(mode==='original')delete next.changes.stadiumUnits;}
 pruneTextPaths(next.changes,fields);if(next.changes.mainMenu)next.changes.mainMenu.texts??={};next.changes.strategyTexts??={};next.changes.improvements??=[];return next;
}
