import {createSpaceMeter} from './deluxe-space-meter.mjs';
import {usesLongNames} from './deluxe-name-runtime.mjs';
import {applyConditionFaces} from './deluxe-hud-faces.mjs';
import {competitionIntroMask} from './deluxe-competition-intro.mjs';
import {applyCompetitionPresentations} from './deluxe-competition-presentation.mjs';
import {applyChampionshipDiagnostic} from './deluxe-championship-compact.mjs';
import {stageMegaCupPrototype} from './deluxe-megacup-prototype.mjs';
import {applyExpandedChampionshipEntry} from './deluxe-competition-runtime.mjs';
import {validateCompetitionSettings,pendingCompetitionSettings} from './deluxe-competitions.mjs';
import {applyLongMenu} from './deluxe-long-menu.mjs';
import {applyNameRuntime} from './deluxe-name-runtime.mjs';
import {applyLowerHud,lowerOptions} from './deluxe-lower-hud.mjs';
import {hudSkinEnabled} from './deluxe-hud-skin.mjs';
import {applyDeluxeVerticalScoreboard,applyDeluxeSevenSegmentHud} from './deluxe-vertical-scoreboard.mjs';
import {applyDeluxeStatisticsTable,statisticsCustomHeader} from './deluxe-statistics-table.mjs';
import {applyDeluxeLiveClock} from './deluxe-live-clock.mjs';
import {handicapSceneActive} from './deluxe-handicap-composition.mjs';
import {announcementSceneActive} from './deluxe-announcement-composition.mjs';
import {stadiumSceneActive} from './deluxe-stadium-design-runtime.mjs';
import {preMatchSceneActive} from './deluxe-prematch-design-runtime.mjs';
import {nativeTitleCompositionSettings,nativeTitleCreditStyle} from './deluxe-title-native-style.mjs';
import {validateTitlePresentation} from './deluxe-title-presentation.mjs';
import {activeMenuScenes} from './deluxe-menu-design-frames.mjs';
import {migrateScreenAdjustments,screenAdjustmentEnabled} from './deluxe-screen-adjustments.mjs';
import {ensureDeluxeTeamAbbreviations} from './deluxe-team-abbreviation.mjs';
import {validateScreenDesigns} from './deluxe-screen-designs.mjs';
import {applyDeluxeIntroFlags} from './deluxe-intro-flags.mjs';
import {applyDeluxeStatisticsSides} from './deluxe-statistics-sides.mjs';
import {applyDeluxeMatchHeaders} from './deluxe-match-headers.mjs';
import {selectionFormationDrafts,usesFlagAboveCrest,validateAppliedSelection} from './deluxe-selection-runtime.mjs';
import {validateIdentityAssets} from './deluxe-identity-assets.mjs';
import {applyDeluxeHandicapLabels} from './deluxe-handicap-labels.mjs';
import {applyDeluxeButtonLabels} from './deluxe-button-labels.mjs';
import {applyDeluxeStadiumUnits} from './deluxe-stadium-data.mjs';
import {applyDeluxePlayerCloseups} from './deluxe-player-closeup.mjs';
import {applyDeluxeGoalkeeperColors} from './deluxe-goalkeeper-colors.mjs';
import {applyDeluxePlayerHair} from './deluxe-player-hair.mjs';
import {applyDeluxeGameplay,validateDeluxeGameplay} from './deluxe-gameplay.mjs';
import {applyDeluxeTactics} from './deluxe-tactics.mjs';
import {applyDeluxeTeamPhotos,ensureDeluxeTeamPhotos} from './deluxe-team-photos.mjs';
import {validateTeamPhotoDrafts} from './deluxe-team-photo-drafts.mjs';
import {stageDeluxeCrestDirectory} from './deluxe-crest-directory.mjs';
import {applyDeluxeGradeScene} from './deluxe-grade-runtime.mjs';
import {applyDeluxeFormationPhotos} from './deluxe-team-photo-runtime.mjs';
import {applyDeluxeOpeningMedia,prepareOpeningSpace} from './deluxe-opening-media.mjs';
import {applyDeluxePrematchLabels,applyDeluxePrematchCursors} from './deluxe-prematch-labels.mjs';
import {applyDeluxeTeamVisuals} from './deluxe-team-visuals.mjs';
import {validateTitleComposer} from './deluxe-title-composer.mjs';
import {prepareDeluxeStructure} from './deluxe-structure.mjs';
import {applyDeluxeGroups,applyDeluxeGroupLabels} from './deluxe-groups.mjs';
import {applyDeluxeGroupVisibility} from './deluxe-group-visibility.mjs';
import {applyDeluxePlayers,applyDeluxePlayerAppearance} from './deluxe-players.mjs';
import {PLUS_STRATEGY_TEXTS, encodePlusStrategyText, readPlusStrategyText} from './plus-strategy-text.mjs';
import {encodeInternalRomTitle, readInternalRomTitle} from './plus-rom-meta.mjs';
import {applyDeluxeTitleScreen} from './deluxe-title-screen.mjs';
import {applyDeluxeMatchAnnouncements} from './deluxe-match-announcements.mjs';
import {applyDeluxeMatchTexts} from './deluxe-match-texts.mjs';
import {installJapan} from './deluxe-japan-audio.mjs';
import {applyDeluxeSounds} from './deluxe-sounds.mjs';
import {applyDeluxeMainMenu} from './deluxe-main-menu.mjs';
import {applyDeluxeMenuTexts} from './deluxe-menu-text.mjs';
import {applyDeluxeNativeChanges} from './deluxe-native-fields.mjs';
import {diffRanges} from './rom-integrity.mjs';
import {applyDeluxeScenarios} from './deluxe-scenarios.mjs';
import {applyDeluxeAnnouncementLayout} from './deluxe-match-announcement-layout.mjs';
import {applyShirtNumberColors,validateShirtNumberColors,SHIRT_NUMBER_COLOR_ID} from './deluxe-shirt-number-color.mjs';

export const DELUXE_SHA256='d2fe66c1ce66c65ce14e478c94be2e616f9e2cad374b5783a6a64d3c1a99cfa9';
export const DELUXE_SCHEMA='isssd-deluxe-project-v1';
export {IMPROVEMENTS} from './deluxe-improvements.mjs';

export function splitRom(file){
  if(!(file instanceof Uint8Array))throw new TypeError('ROM deve ser Uint8Array');
  const headerSize=file.length%0x8000===512?512:0;
  if(file.length-headerSize!==0x200000)throw new Error('Esta etapa suporta somente a base Deluxe de 2 MB');
  return {header:file.slice(0,headerSize),rom:file.slice(headerSize)};
}
export async function identifyDeluxe(file){
  const {header,rom}=splitRom(file);
  const hash=await globalThis.crypto.subtle.digest('SHA-256',rom);
  const sha256=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(sha256!==DELUXE_SHA256)throw new Error('ROM incompatível: selecione o Deluxe original (USA). Plus e hacks não são aceitos neste fluxo.');
  return {id:'deluxe-usa',sha256,size:rom.length,headerSize:header.length,title:readInternalRomTitle(rom)};
}
export async function createDeluxeProject(file){
  const base=await identifyDeluxe(file);
  return {schema:DELUXE_SCHEMA,version:1,base,changes:{strategyTexts:{},improvements:[]}};
}
function object(value,label){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError(label+' inválido');
  return value;
}
function keys(value,allowed,label){
  object(value,label);
  for(const key of Object.keys(value))if(!allowed.includes(key))throw new Error(label+': campo não suportado '+key);
}
export function buildDeluxeProject(file,project,options){
  return processDeluxeProject(file,project,options,false);
}
export function analyzeDeluxeSpace(file,project,options){
  return processDeluxeProject(file,project,options,true);
}
async function processDeluxeProject(file,project,options,measure){
  const base=await identifyDeluxe(file);
  keys(project,['schema','version','base','changes'],'projeto');
  if(project.schema!==DELUXE_SCHEMA||project.version!==1||project.base?.sha256!==base.sha256||project.base?.id!==base.id)throw new Error('Projeto não pertence à base Deluxe original');
  keys(project.changes,['conditionFaces','lowerHud','internalNames','strategyTexts','internalTitle','improvements','nativeTexts','cursorHelp','stadiums','stadiumUnits','menuTexts','mainMenu','sounds','japaneseAudio','trainingHud','matchAnnouncements','matchStatistics','titleScreen','players','hairSpriteEdits','groups','structure','titleComposer','titlePresentation','groupLabels','teamVisuals','preMatchLabels','handicapLabels','buttonLabels','openingMedia','openingStart','openingHidden','teamPhotos','teamPhotoDrafts','tactics','hiddenGroups','scenarios','shirtNumberColors','identityAssets','selectionLayout','selectionLayoutApplied','screenDesigns','teamAbbreviations','screenAdjustments','screenOptions','screenOptionsApplied','championshipPots','megaCup','cupGroupVisual','cupBracketVisual','leagueVisual','competitionVisuals','competitionIntro'],'alterações');
  project=ensureDeluxeTeamAbbreviations(ensureDeluxeTeamPhotos(structuredClone(project)));
  const changes=project.changes;
  if(changes.internalNames!==undefined&&typeof changes.internalNames!=='boolean')throw Error('Editor de nomes inválido');
  if(changes.conditionFaces!==undefined&&typeof changes.conditionFaces!=='boolean')throw Error('Opção de carinhas inválida.');
  if(changes.lowerHud!==undefined)lowerOptions(changes);
  validateCompetitionSettings(changes);
  validateScreenDesigns(changes.screenDesigns);
  validateIdentityAssets(changes.identityAssets);
  validateAppliedSelection(changes.selectionLayoutApplied);
  migrateScreenAdjustments(changes,{strictLegacy:true});
  const appliedTeamPhotos=validateTeamPhotoDrafts(changes.teamPhotoDrafts);
  if(changes.titleComposer!==undefined)validateTitleComposer(changes.titleComposer);
  validateTitlePresentation(changes.titlePresentation);
  if(!Array.isArray(changes.improvements))throw new Error('Lista de melhorias inválida');
  validateDeluxeGameplay(changes.improvements);
  const numberTeamCount=changes.structure?.teams.length??36;
  validateShirtNumberColors(changes.shirtNumberColors,numberTeamCount);
  const {rom,header}=splitRom(file);
  // Relocate only the working copy. Native signature checks always use rom.
  const releases=measure?[]:undefined;
  const initial=changes.openingHidden?rom.slice():rom,romSpace=prepareOpeningSpace(initial,rom,changes.openingHidden,releases);
  const meter=measure?createSpaceMeter(initial,romSpace,releases):null;
  options={...options,romSpace};
  const playerBase=prepareDeluxeStructure(initial,changes.structure,usesFlagAboveCrest(changes.selectionLayoutApplied)?28:undefined,screenAdjustmentEnabled(changes,'teamAbbreviations'),romSpace);
  let out=playerBase.slice();
  meter?.record('Estrutura de equipes',out);
  if(changes.structure&&changes.groups!==undefined)throw Error('Use os grupos da estrutura ampliada');
  if(changes.structure&&changes.groupLabels!==undefined)throw Error('Use os nomes dos grupos da estrutura ampliada');
  applyDeluxeGroupLabels(out,rom,changes.groupLabels);
  meter?.record('Nomes de grupos',out);
  const texts=object(changes.strategyTexts,'textos');
  keys(texts,PLUS_STRATEGY_TEXTS.map(x=>x.id),'textos');
  for(const item of PLUS_STRATEGY_TEXTS){
    if(!Object.hasOwn(texts,item.id))continue;
    if(typeof texts[item.id]!=='string')throw new TypeError('Texto deve ser string');
    // Reuse the existing encoder only for the eight byte-identical native records.
    if(texts[item.id]!==readPlusStrategyText(rom,item.id))
      out.set(encodePlusStrategyText(texts[item.id]).bytes,item.pc);
  }
  meter?.record('Textos de estratégia',out);
  applyDeluxeGroups(out,rom,changes.groups);
  meter?.record('Grupos',out);
  applyDeluxePlayers(out,playerBase,changes.players,usesLongNames(changes));
  meter?.record('Jogadores',out);
  applyDeluxeNativeChanges(out,rom,changes);
  meter?.record('Textos nativos e estádios',out);
  const scenarioTexts=applyDeluxeScenarios(out,rom,changes);
  meter?.record('Cenários',out);
  applyDeluxeMenuTexts(out,rom,scenarioTexts,changes);
  meter?.record('Textos de menus',out);
  applyDeluxeMainMenu(out,rom,changes.mainMenu);
  meter?.record('Menu principal',out);
  applyDeluxePrematchLabels(out,rom,changes.preMatchLabels,romSpace);
  meter?.record('Textos da pré-partida',out);
  if(screenAdjustmentEnabled(changes,'prematchCursors'))applyDeluxePrematchCursors(out,rom);
  meter?.record('Cursores da pré-partida',out);
  applyDeluxeSounds(out,rom,changes.sounds);
  meter?.record('Sons',out);
  applyDeluxeMatchTexts(out,rom,changes);
  meter?.record('Textos de partida',out);
  applyDeluxeTitleScreen(out,rom,nativeTitleCompositionSettings(rom,changes),nativeTitleCreditStyle(rom,changes),romSpace);
  meter?.record('Tela de título',out);
  if(Object.hasOwn(changes,'internalTitle')){
    if(typeof changes.internalTitle!=='string')throw new TypeError('Título deve ser string');
    out.set(encodeInternalRomTitle(changes.internalTitle),0x7fc0);
  }
  meter?.record('Nome interno da ROM',out);
  out=applyDeluxeTeamVisuals(out,rom,changes.structure,changes.teamVisuals,screenAdjustmentEnabled(changes,'teamAbbreviations'),romSpace);
  meter?.record('Identidade visual',out);
  out=applyDeluxeTeamPhotos(out,rom,changes.structure,changes.teamPhotos,romSpace);
  meter?.record('Fotos das equipes',out);
  applyDeluxePlayerAppearance(out,playerBase,changes.players);
  meter?.record('Aparência dos jogadores',out);
  out=applyDeluxeTactics(out,rom,project,romSpace);
  meter?.record('Táticas e formações',out);
  out=applyDeluxePlayerHair(out,rom,project,playerBase);
  meter?.record('Cabelos',out);
  out=applyDeluxeGoalkeeperColors(out,rom,project,romSpace);
  meter?.record('Cores dos goleiros',out);
  out=applyDeluxePlayerCloseups(out,rom,project,romSpace);
  meter?.record('Retratos',out);
  const megaCupApplied=changes.megaCup!==undefined&&!options?.skipMegaCupRuntime;
  const championshipApplied=changes.championshipPots!==undefined&&options?.enableChampionshipRuntime!==false;
  const megaCupBatteryAdded=megaCupApplied&&!changes.improvements.includes('password-save');
  const championshipBatteryAdded=championshipApplied&&!changes.improvements.includes('password-save');
  out=applyDeluxeGameplay(out,rom,(megaCupBatteryAdded||championshipBatteryAdded)?[...changes.improvements,'password-save']:changes.improvements,romSpace,meter);
  meter?.record('Salvar por bateria',out);
  if(changes.improvements.includes(SHIRT_NUMBER_COLOR_ID))out=applyShirtNumberColors(out,rom,changes.shirtNumberColors,numberTeamCount,romSpace);
  meter?.record('Cores dos números',out);
  applyDeluxeAnnouncementLayout(out,rom,changes,romSpace);
  meter?.record('Anúncio da partida',out);
  applyDeluxeHandicapLabels(out,rom,changes.handicapLabels);
  meter?.record('Handicap',out);
  applyDeluxeMatchHeaders(out,changes);
  meter?.record('Cabeçalhos de partida',out);
  applyDeluxeButtonLabels(out,rom,changes.buttonLabels);
  meter?.record('Legendas de botões',out);
  applyDeluxeStadiumUnits(out,rom,changes.stadiumUnits);
  meter?.record('Unidades dos estádios',out);
  const gradeActive=changes.selectionLayoutApplied?.gridLabels===true&&(changes.screenDesigns?.['05']?.layout??'grade-destaque')==='grade-destaque';
  const formationDrafts=gradeActive?null:selectionFormationDrafts(rom,changes.selectionLayoutApplied?.gridLabels?{...project,changes:{...changes,selectionLayoutApplied:undefined}}:project);
  applyDeluxeGroupVisibility(out,rom,project);
  meter?.record('Visibilidade dos grupos',out);
  out=applyDeluxeMatchAnnouncements(out,rom,changes.matchAnnouncements,romSpace);
  meter?.record('Avisos de partida',out);
  if(!gradeActive)out=applyDeluxeFormationPhotos(out,rom,project,formationDrafts,romSpace);
  meter?.record('Fotos de formação',out);
  const statisticsHeaderThemed=statisticsCustomHeader(out,changes,rom,options);
  meter?.record('Cabeçalho de estatísticas',out);
  applyDeluxeStatisticsSides(out,changes,statisticsHeaderThemed,options);
  meter?.record('Siglas das equipes',out);
  const liveClockApplied=applyDeluxeLiveClock(out,rom,changes,options);
  meter?.record('Relógio',out);
  applyDeluxeIntroFlags(out,rom,project);
  meter?.record('Bandeiras de entrada',out);
  // Allocate media after all other expansion assets so their banks remain intact.

  out=applyDeluxeOpeningMedia(out,rom,changes.openingMedia,changes.openingStart,changes.openingHidden,romSpace);
  meter?.record('Abertura',out);
  // Arquivo dos escudos fonte com as paletas completas, separado das variantes da grade.
  const hasCrests=changes.selectionLayoutApplied?.mode!==undefined&&changes.selectionLayoutApplied.mode!=='classic'&&changes.identityAssets?.enabled!==false&&Object.values(changes.identityAssets?.teams??{}).some(entry=>entry?.useCrest!==false&&entry?.crest);
  let crestDirectory=null;
  if(hasCrests){
    if(out.length!==0x400000)throw Error('Escudos 4bpp exigem ROM expandida de 4 MB.');
    crestDirectory=stageDeluxeCrestDirectory(out,project,{begin:0x2d8000,romSpace});
    out=crestDirectory.rom;
  meter?.record('Escudos',out);
  }
  const statisticsTableApplied=applyDeluxeStatisticsTable(out,changes,rom,options);
  meter?.record('Tabela de estatísticas',out);
  const verticalScoreboardApplied=applyDeluxeVerticalScoreboard(out,changes,options);
  meter?.record('Placar vertical',out);
  const digitalHudApplied=applyDeluxeSevenSegmentHud(out,rom,changes,options);
  meter?.record('Placar digital',out);
  const expandedChampionshipEntryApplied=!championshipApplied&&applyExpandedChampionshipEntry(out,rom,changes.structure);
  meter?.record('Entrada do campeonato',out);
  if(changes.structure?.teams.length===60)applyNameRuntime(out,changes,romSpace);
  meter?.record('Nomes de jogadores',out);
  if(meter&&options.onSpaceProgress)options.onSpaceProgress(meter.report(out.length));
  if(gradeActive||competitionIntroMask(changes)||activeMenuScenes(changes).length||stadiumSceneActive(changes)||preMatchSceneActive(changes)||announcementSceneActive(changes)||handicapSceneActive(changes))out=await applyDeluxeGradeScene(out,rom,playerBase,project,options,gradeActive);
  meter?.record('Telas, menus e atlas compartilhado',out);
  let megaHooks;
  if(megaCupApplied){const stage=stageMegaCupPrototype(out,rom,changes,romSpace);out=stage.rom;megaHooks=stage.hooks;}
  meter?.record('Liga Mundial',out);
  if(championshipApplied)out=applyChampionshipDiagnostic(out,rom,changes,{megaHooks,battery:true,romSpace}).rom;
  meter?.record('Copa do Mundo',out);
  const competitionPresentationsApplied=applyCompetitionPresentations(out,rom,changes,{championshipApplied,megaCupApplied});
  meter?.record('Apresentações de competições',out);
  if(changes.structure?.teams.length!==60)applyNameRuntime(out,changes,romSpace);
  else if(usesLongNames(changes))out[0x7fd8]=6;
  meter?.record('Nomes de jogadores',out);
  applyLongMenu(out,changes);
  meter?.record('Nomes nos menus',out);
  applyLowerHud(out,changes);
  meter?.record('Placar inferior',out);
  applyConditionFaces(out,changes);
  meter?.record('Ícones de condição',out);
  out=installJapan(out,changes.japaneseAudio,romSpace);
  meter?.record('Narração e comentários',out);
  if(meter)return meter.report(out.length);
  const edited=diffRanges(rom,out).changedBytes>0;
  if(edited){
    // For the supported 2 MB power-of-two ROM the checksum quartet contributes
    // 0x1FE to the final sum. Keep the original checksum on an untouched export.
    out.set([0xff,0xff,0,0],0x7fdc);
    if(out.length===0x800000)out.copyWithin(0x407fdc,0x7fdc,0x7fe0);
    const sum=out.reduce((sum,b)=>(sum+b)&0xffff,0),complement=sum^0xffff;
    out.set([complement&255,complement>>>8,sum&255,sum>>>8],0x7fdc);
    if(out.length===0x800000)out.copyWithin(0x407fdc,0x7fdc,0x7fe0);
  }
  const output=new Uint8Array(header.length+out.length);
  output.set(header);output.set(out,header.length);
  const openingSpace=romSpace.summary();
  return {openingSpace,competitionIntrosApplied:competitionIntroMask(changes),competitionPresentationsApplied,megaCupApplied,megaCupBatteryAdded,championshipApplied,championshipBatteryAdded,expandedChampionshipEntryApplied,pendingCompetitions:pendingCompetitionSettings({...changes,...(megaCupApplied?{megaCup:undefined}:{}),...(championshipApplied?{championshipPots:undefined}:{})}),richHudApplied:verticalScoreboardApplied&&digitalHudApplied&&liveClockApplied&&hudSkinEnabled(changes),statisticsHeaderThemed,digitalHudApplied,verticalScoreboardApplied,statisticsTableApplied,liveClockApplied,appliedMenuScreens:[...new Set([...activeMenuScenes(changes).map(s=>s.id),...(stadiumSceneActive(changes)?['08']:[]),...(preMatchSceneActive(changes)?['07']:[]),...(announcementSceneActive(changes)?['09']:[]),...(handicapSceneActive(changes)?['06']:[])])],rom:output,diff:diffRanges(rom,out),expanded:out.length>rom.length,base,appliedTeamPhotos,pendingTeamPhotos:[],crestStorage:crestDirectory?{directoryCpu:crestDirectory.directoryCpu,records:crestDirectory.records.length}:null};
}
