import {validateCompetitionSettings} from './deluxe-competitions.mjs';
// Partial project snapshots. Paths are a fixed allowlist; never merge arbitrary
// objects from an external file into the project. Missing entries mean reset
// that field to its ROM/default value, not a merge of stale overrides.
import {DELUXE_SCHEMA} from './deluxe-project.mjs';
import {deluxeTeamIdentity} from './deluxe-team-identity.mjs';
import {DELUXE_SCREEN_EDITORS} from './deluxe-screen-scenes.mjs';
import {DELUXE_MENU_SECTIONS} from './deluxe-menu-text.mjs';
import {SCREEN_ADJUSTMENTS} from './deluxe-screen-adjustments.mjs';

export const MODULE_SCHEMA='isssd-deluxe-module-v1';
const screen=(id,...paths)=>['screenDesigns.'+id,...paths];
const screenTexts=id=>{
 const config=DELUXE_SCREEN_EDITORS.find(s=>s.id===id);
 return (config?.sections??[config?.section]).filter(Boolean).flatMap(section=>DELUXE_MENU_SECTIONS.find(s=>s.id===section).fields.filter(f=>!config.fieldIds||config.fieldIds.includes(f[0])).map(f=>'menuTexts.'+section+'.'+f[0]));
};
const opening=id=>['openingMedia.'+id,'openingStart.'+id,'openingHidden.'+id];
const def=(label,extension,paths,teams=false,flags=[])=>({label,extension:'.issd'+extension,paths,teams,flags});
export const DELUXE_MODULES=Object.freeze({
 overview:def('Dados da ROM','romdata',['internalTitle']),
 groups:def('Grupos','groups',['groups','groupLabels','structure.groups','structure.labels','structure.secret','hiddenGroups'],true),
 teams:def('Equipes','teams',['structure.teams','teamAbbreviations','teamVisuals','teamPhotos','teamPhotoDrafts','identityAssets.teams','identityAssets.enabled','shirtNumberColors'],true,['independent-shirt-number-color']),
 players:def('Jogadores','players',['players','hairSpriteEdits'],true),
 tactics:def('Táticas e formações','tactics',['tactics'],true),
 'opening-konami':def('Abertura Konami','opening1',opening('konami')),
 'opening-international':def('Abertura International','opening2',opening('international')),
 'opening-we-love-soccer':def('Abertura We Love Soccer','opening3',opening('we-love-soccer')),
 'title-screen':def('Tela de título','title',['titleScreen','titleComposer','titlePresentation']),
 menu:def('Menu principal','menu',screen('01','mainMenu')),
 'open-game':def('Jogatina','jogatina',screen('02',...screenTexts('open-game'))),
 'player-count':def('Número de jogadores','count',screen('04')),
 'team-selection':def('Seleção de equipes','selection',screen('05','selectionLayout','selectionLayoutApplied','identityAssets.display.selection')),
 handicap:def('Handicap','handicap',screen('06','handicapLabels',...screenTexts('handicap'))),
 'pre-match':def('Menu pré-partida','prematch',screen('07','preMatchLabels','identityAssets.display.lineup')),
 'stadium-screen':def('Seleção de estádio','stadiumscreen',screen('08',...screenTexts('stadium-screen')),false,['stadium-layout']),
 'match-announcement':def('Anúncio da partida','announcement',screen('09','identityAssets.display.announcement',...screenTexts('match-announcement')),false,['announcement-layout']),
 'match-intro':def('Apresentação da partida','intro',screen('match-intro')),
 scoreboard:def('Placar','scoreboard',screen('scoreboard','identityAssets.display.scoreboard')),
 'match-statistics':def('Estatísticas da partida','statistics',screen('match-statistics','matchStatistics','identityAssets.display.statistics')),
 'match-notices':def('Avisos na partida','notices',['matchAnnouncements']),
 texts:def('Textos','texts',['strategyTexts','nativeTexts','menuTexts','cursorHelp','trainingHud','matchAnnouncements','matchStatistics','preMatchLabels','handicapLabels','buttonLabels','mainMenu.texts','titleScreen.texts']),
 cursor:def('Cursor','cursor',['cursorHelp']),
 options:def('Opções','options',screen('options','menuTexts.options-native')),
 rules:def('Regras e árbitro','rules',screen('rules','menuTexts.rules-native')),
 training:def('Treinos','training',['screenDesigns.training-mode','screenDesigns.training-practice','menuTexts.training-native','trainingHud','preMatchLabels.trainingStart','preMatchLabels.challengeStart']),
 'cup-intro-screen':def('Copa do Mundo · abertura','cupintro',['competitionIntro.cup']),
 'league-intro-screen':def('Liga Mundial · abertura','leagueintro',['competitionIntro.league']),
 'league-table-screen':def('Liga · tabelas','leaguetable',['leagueVisual']),
 'competition-menu':def('Competições · consulta','compmenu',['competitionVisuals.menu']),
 'competition-defeat':def('Competições · derrota','compdefeat',['competitionVisuals.defeat','menuTexts.results-native.data_87d73a']),
 'competition-victory':def('Competições · vitória','compvictory',['competitionVisuals.victory','menuTexts.results-native.data_87d75a','menuTexts.results-native.data_87d769']),
 'competition-password':def('Competições · senha','comppassword',['competitionVisuals.password','menuTexts.password-native.data_87edbd','menuTexts.password-native.data_87edd6']),
 'cup-bracket-screen':def('Copa · eliminatórias','cupbracket',['cupBracketVisual']),
 'cup-group-screen':def('Copa do Mundo · fase de grupos','cupgroup',['cupGroupVisual']),
 championship:def('Copa do Mundo','campeonato',['championshipPots'],true),
 megacup:def('Liga Mundial','megacopa',['megaCup']),
 scenarios:def('Cenários','scenarios',screen('scenarios','scenarios','menuTexts.scenario-native'),true),
 stadiums:def('Estádios','stadiums',['stadiums','stadiumUnits']),
 sounds:def('Sons e vozes','sounds',['sounds']),
 improvements:def('Correções e melhorias','improvements',['improvements']),
});
for(const [key,config] of Object.entries(SCREEN_ADJUSTMENTS))DELUXE_MODULES[config.panel].paths.push('screenAdjustments.'+key);
const own=(o,k)=>o!=null&&Object.hasOwn(o,k);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function moduleFor(scope){if(!own(DELUXE_MODULES,scope))throw Error('Categoria de importação desconhecida.');return DELUXE_MODULES[scope];}
function projectCheck(p){if(p?.schema!==DELUXE_SCHEMA||p.version!==1||!p.base?.sha256||!object(p.changes))throw Error('Projeto Deluxe inválido.');}
function context(p){const s=p.changes.structure;return {expanded:!!s,slots:Array.from({length:s?.teams.length??36},(_,i)=>({id:deluxeTeamIdentity(i,s).plusId,source:s?.teams?.[i]?.sourceTeam??i}))};}
const read=(o,path)=>path.split('.').reduce((v,k)=>own(v,k)?v[k]:undefined,o);
function write(o,path,value){
 const keys=path.split('.'),last=keys.pop(),parents=[];
 for(const k of keys){if(!own(o,k)){if(value===undefined)return;o[k]={};}if(!object(o[k]))throw Error('Estrutura incompatível em '+path);parents.push([o,k]);o=o[k];}
 if(value!==undefined){o[last]=structuredClone(value);return;}
 if(!own(o,last))return;delete o[last];
 for(const [parent,k] of parents.reverse()){if(Object.keys(parent[k]).length)break;delete parent[k];}
}
function pathsFor(p,scope){
 const paths=moduleFor(scope).paths;
 return paths.filter(path=>scope==='groups'?p.changes.structure?path!=='groups'&&path!=='groupLabels':!path.startsWith('structure.'):scope==='teams'?p.changes.structure?path!=='teamAbbreviations':path!=='structure.teams':true);
}
function rejectUnsafe(v){
 if(typeof v==='number'&&!Number.isFinite(v))throw Error('Número inválido.');
 if(v&&typeof v==='object')for(const k of Object.keys(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Chave inválida no arquivo.');rejectUnsafe(v[k]);}
}
export function exportDeluxeModule(project,scope){
 projectCheck(project);const m=moduleFor(scope),data={};
 for(const path of pathsFor(project,scope)){const value=read(project.changes,path);if(value!==undefined)data[path]=structuredClone(value);}
 return {schema:MODULE_SCHEMA,version:1,scope,baseSha256:project.base.sha256,...(m.teams?{roster:context(project)}:{}),data,...(m.flags.length?{flags:m.flags.filter(id=>project.changes.improvements?.includes(id))}:{})};
}
export function importDeluxeModule(project,scope,payload){
 projectCheck(project);const m=moduleFor(scope);rejectUnsafe(payload);
 if(!object(payload)||payload.schema!==MODULE_SCHEMA||payload.version!==1||payload.scope!==scope||!object(payload.data)||Object.keys(payload).some(k=>!['schema','version','scope','baseSha256','roster','data','flags'].includes(k)))throw Error('Arquivo incompatível. Selecione um arquivo '+m.extension+' exportado desta categoria.');
 if(payload.baseSha256!==project.base.sha256)throw Error('O arquivo pertence a outra ROM-base.');
 if(m.teams&&JSON.stringify(payload.roster)!==JSON.stringify(context(project)))throw Error('Estrutura de equipes incompatível: confira a quantidade, a identidade, a ordem dos slots e as equipes-base. Nenhuma alteração foi aplicada.');
 if(!m.teams&&own(payload,'roster'))throw Error('Metadados de equipes não esperados.');
 const paths=pathsFor(project,scope);for(const key of Object.keys(payload.data))if(!paths.includes(key))throw Error('Campo fora da categoria: '+key);
 if(m.flags.length?(!Array.isArray(payload.flags)||new Set(payload.flags).size!==payload.flags.length||payload.flags.some(id=>!m.flags.includes(id))):own(payload,'flags'))throw Error('Opções de melhoria incompatíveis.');
 // A structural team list cannot change the slot identity or base resource;
 // that would silently change the default players and tactics in the target.
 if(scope==='teams'&&project.changes.structure&&!Array.isArray(payload.data['structure.teams']))throw Error('Lista de equipes ausente.');
 if(scope==='groups'&&project.changes.structure&&(!Array.isArray(payload.data['structure.groups'])||!!payload.data['structure.secret']!==!!project.changes.structure.secret))throw Error('Organização de grupos incompatível com a estrutura atual.');
 const next=structuredClone(project);
 for(const path of paths)write(next.changes,path,payload.data[path]);
 if(scope==='teams'&&JSON.stringify(context(next))!==JSON.stringify(context(project)))throw Error('A importação não pode substituir as identidades ou equipes-base dos slots.');
 if(m.flags.length)next.changes.improvements=[...next.changes.improvements.filter(id=>!m.flags.includes(id)||payload.flags.includes(id)),...payload.flags.filter(id=>!next.changes.improvements.includes(id))];
 next.changes.strategyTexts??={};next.changes.improvements??=[];
 if(next.changes.mainMenu)next.changes.mainMenu.texts??={};
 validateCompetitionSettings(next.changes);
 return next;
}
