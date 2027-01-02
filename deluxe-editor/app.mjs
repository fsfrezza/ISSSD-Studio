import {installSpacePanel} from './space-panel.mjs';
import {usesLongNames} from '../src/core/deluxe-name-runtime.mjs';
import {renderCompetitionIntroEditor} from './competition-intro-editor.mjs';
import {renderCompetitionPresentationEditor} from './competition-presentation-editor.mjs';
import {COMPETITION_PRESENTATIONS} from '../src/core/deluxe-competition-presentation.mjs';
import {renderLeagueTableEditor} from './league-table-editor.mjs';
import {leagueVisualActive} from '../src/core/deluxe-league-visual.mjs';
import {cupGroupVisualActive} from '../src/core/deluxe-cup-group-visual.mjs';
import {renderCupBracketEditor} from './cup-bracket-editor.mjs';
import {cupBracketVisualActive} from '../src/core/deluxe-cup-bracket-visual.mjs';
import {renderCupGroupEditor} from './cup-group-editor.mjs';
import {renderMegaCup} from './megacup-editor.mjs';
import {renderChampionship} from './championship-editor.mjs';
import {validateCompetitionSettings} from '../src/core/deluxe-competitions.mjs';
import {installModuleTransfer} from './module-transfer.mjs';
import {pendingMatchDesigns,pendingPriorityDesigns,DESIGN_SCREENS as DESIGN_SCREEN_NAMES} from '../src/core/deluxe-screen-designs.mjs';
import {validateTitlePresentation,hasTitlePresentationDraft} from '../src/core/deluxe-title-presentation.mjs';
import {installScreenAdjustments} from './screen-adjustments.mjs';
import {migrateScreenAdjustments,validateScreenAdjustments} from '../src/core/deluxe-screen-adjustments.mjs';
import {installProjectFileActions} from './project-file-actions.mjs';
import {installMatchHuds} from './match-huds.mjs';
import {installScreenDesigns} from './screen-designs.mjs';
import {DESIGN_SCREENS,MATCH_DESIGN_SCREENS,validateScreenDesigns,isExperimentalScreenLayout} from '../src/core/deluxe-screen-designs.mjs';
import {automaticTeamAbbreviation,explicitTeamAbbreviation,setTeamAbbreviation,ensureDeluxeTeamAbbreviations,preserveNativeTeamAbbreviations,validateNativeTeamAbbreviations} from '../src/core/deluxe-team-abbreviation.mjs';
import {appendTeamPixelEditors,appendTeamPhotoEditor} from './team-pixels.mjs';
import {renderSelectionLayoutEditor} from './selection-layout.mjs';
import {gradeDisplayArtwork} from '../src/core/deluxe-grade-artwork.mjs';
import {gradeAreaArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {installSelectionDesignEditor} from './selection-designs.mjs';
import {renderOverview,adjacentTeam} from './overview.mjs';
import {installRosterTools} from './roster-tools.mjs';
import {renderPlayerAppearancePanel} from './player-appearance.mjs';
import {deluxeTeamPicture,deluxeTeamFlag} from '../src/core/deluxe-team-preview.mjs';
import {ensureDeluxeTeamPhotos} from '../src/core/deluxe-team-photos.mjs';
import {drawIndexedPreview,deluxeVisualRow,deluxePlayerPalette,deluxeAppearance,deluxeUniformFramePicture,visualTeamId} from '../src/core/deluxe-visual-preview.mjs';
import {SHIRT_NUMBER_COLOR_ID} from '../src/core/deluxe-shirt-number-color.mjs';
import {installTacticsEditor} from './tactics-editor.mjs';
import {installOpeningEditors} from './opening-editors.mjs';
import {installScenarioEditor} from './scenario-editor.mjs';
import {scenarioHeaderId,scenarioDescriptionId} from '../src/core/deluxe-scenarios.mjs';
import {installScreenEditors} from './screen-editors.mjs';
import {installPreviewComparison} from './preview-comparison.mjs';
import {IMPROVEMENT_SECTIONS,deluxeImprovementState,deluxeStructureSummary} from '../src/core/deluxe-improvements.mjs';
import {availablePlusTeams,addPlusCatalogGroup,applyPlusGroupOrganization} from '../src/core/deluxe-group-catalog.mjs';
import {deluxeGroupView,swapDeluxeProjectGroups,structureGroupRows,setStructureGroupRows} from '../src/core/deluxe-team-identity.mjs';
import {validateHiddenGroups} from '../src/core/deluxe-group-visibility.mjs';
import {TITLE_FONT_ROWS} from '../src/core/title-font-glyphs.mjs';
import {installTitleComposer} from './title-composer.mjs';
import {titlePhotoPixels,importTitlePhoto} from '../src/core/deluxe-title-photos.mjs';
import {textPresetFields,applyTextPreset} from '../src/core/deluxe-text-presets.mjs';
import {attachTextField,installTextFilters} from './text-workspace.mjs';
import {filterSounds,installSoundWorkspace,soundLabel} from './sound-workspace.mjs';
import {deluxeMainMenuScene} from '../src/core/deluxe-main-menu-scene.mjs';
import {addDeluxeStructureGroup,prepareDeluxeStructure,validateDeluxeStructure} from '../src/core/deluxe-structure.mjs';
import {readDeluxeGroups,DELUXE_GROUP_LABELS,moveDeluxeGroupTeam} from '../src/core/deluxe-groups.mjs';
import {DELUXE_TEAMS,PLAYER_SKILLS,PLAYER_POSITIONS,readDeluxePlayer,planDeluxeJerseySwap,applyDeluxePlayers} from '../src/core/deluxe-players.mjs';
import {TITLE_LAYERS,titleBackgroundPixels,importTitleBackground,titleCompositePixels,transformTitleLayer} from '../src/core/deluxe-title-background.mjs';
import {createDeluxeProject,buildDeluxeProject as buildProjectCore,DELUXE_SCHEMA,splitRom} from '../src/core/deluxe-project.mjs';
function buildDeluxeProject(file,project){
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'){
  return buildProjectCore(file,project,{canvasFactory:(w,h)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }});
 }
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./rom-worker.mjs',import.meta.url),{type:'module'});
  const fail=message=>{worker.terminate();reject(Error(message));};
  worker.onerror=event=>fail(event.message||'Não foi possível iniciar a geração em segundo plano.');
  worker.onmessageerror=()=>fail('Não foi possível receber o resultado da geração.');
  worker.onmessage=({data})=>{
   worker.terminate();
   if(data.error)reject(Error(data.error));
   else resolve(data.result);
  };
  try{worker.postMessage({file,project});}catch(error){fail(error.message);}
 });
}
import {PLUS_STRATEGY_TEXTS,readPlusStrategyText,encodePlusStrategyText} from '../src/core/plus-strategy-text.mjs';
import {NATIVE_SCREEN_TEXT_FIELDS,CURSOR_HELP_FIELDS,readStadiums,readNativeField,readCursorHelp,encodeNativeField} from '../src/core/deluxe-native-fields.mjs';
import {readDeluxeStadiumData} from '../src/core/deluxe-stadium-data.mjs';
import {encodeCursorText} from '../src/core/cursor-text-codec.mjs';
import {DELUXE_MENU_SECTIONS,menuFieldCapacityLabel,validateMenuTextField,RULES_GRAPHIC_PORTUGUESE,rulesUseGraphicText} from '../src/core/deluxe-menu-text.mjs';
import {PLUS_MAIN_MENU_IDS,PLUS_MAIN_MENU_ORIGINAL,deluxeMainMenuPreview} from '../src/core/deluxe-main-menu.mjs';
import {SOUND_SLOTS,originalSound,selectedSound,soundEntry,decodeBrrPreview,galvaoSoundChoices,fb96SoundChoices} from '../src/core/deluxe-sounds.mjs';
import {GAME_AUDIO_RATE,prepareAudio,encodeBrr,pcmToWav} from '../src/core/audio-conversion.mjs';
import {TRAINING_HUD_FIELDS,MATCH_STATISTICS_FIELDS,encodeTrainingHud,renderMatchStatistics} from '../src/core/deluxe-match-texts.mjs';
import {MATCH_ANNOUNCEMENTS,renderMatchAnnouncements,announcementPreview} from '../src/core/deluxe-match-announcements.mjs';
import {TITLE_TEXT_FIELDS,TITLE_SUPPORTED_CHARACTERS,readTitleText,validateTitleText,readTitlePalettes} from '../src/core/deluxe-title-screen.mjs';
import {titleLogoPixels,importTitleLogo} from '../src/core/deluxe-title-logo.mjs';
const $=id=>document.getElementById(id);
let file=null,project=null,opening=0,pendingProject=null;
let audioContext=null,audioSource=null;
const refreshSpace=installSpacePanel(()=>({file,project}));
function status(value){$('status').textContent=value;}
function requestProjectRom(){try{$('rom').click();}catch{$('status').textContent='O navegador não abriu o seletor automaticamente. Use Selecionar ROM e abrir projeto.';}}
$('selectProjectRom').onclick=requestProjectRom;
$('openProjectButton').onclick=()=>{if(!file){status('Abra primeiro uma ROM Deluxe original (USA).');return;}$('load').click();};
function showProjectRomRequest(value,name='Projeto Deluxe'){$('projectRomRequest').hidden=!value;$('pendingProjectName').textContent=value?name:'';}

function download(data,name,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function refreshCompetitionIntro(){for(const [id,host] of [['cup','cupIntroFields'],['league','leagueIntroFields']])renderCompetitionIntroEditor($(host),project,id,()=>{fileActions.clearDownload();status('Abertura atualizada; salve o projeto.');});}
document.addEventListener('deluxe:competition-intro-open',refreshCompetitionIntro);
function refreshLeagueTable(){renderLeagueTableEditor($('leagueTableFields'),project,file,()=>{fileActions.clearDownload();status('Composição das tabelas da Liga atualizada; salve o projeto.');});}
document.addEventListener('deluxe:league-table-open',refreshLeagueTable);
function refreshCompetitionPresentation(){for(const [id,host]of [['menu','competitionMenuFields'],['defeat','competitionDefeatFields'],['victory','competitionVictoryFields'],['password','competitionPasswordFields']])renderCompetitionPresentationEditor($(host),project,file,id,()=>{fileActions.clearDownload();for(const row of $('menuTexts').querySelectorAll('.text-workspace-row')){const [section,key]=row.textWorkspaceField.key.split('/');if(['results-native','password-native'].includes(section))row.syncTextValue?.(project.changes.menuTexts?.[section]?.[key]??row.textWorkspaceField.original);}status('Composição da competição atualizada; salve o projeto.');});}
document.addEventListener('deluxe:competition-presentation-open',refreshCompetitionPresentation);
function refreshCupBracket(){renderCupBracketEditor($('cupBracketFields'),project,file,()=>{fileActions.clearDownload();status('Composição do chaveamento atualizada; salve o projeto.');});}
document.addEventListener('deluxe:cup-bracket-open',refreshCupBracket);
function refreshCupGroup(){renderCupGroupEditor($('cupGroupFields'),project,file,()=>{fileActions.clearDownload();status('Composição da fase de grupos atualizada; salve o projeto.');});}
document.addEventListener('deluxe:cup-group-open',refreshCupGroup);
function refreshChampionship(){renderChampionship($('championshipFields'),project,()=>{refreshChampionship();fileActions.clearDownload();status('Copa do Mundo atualizado no projeto; salve o projeto para gravar.');});}
document.addEventListener('deluxe:championship-open',refreshChampionship);
function refreshMegaCup(){renderMegaCup($('megaCupFields'),project,()=>{fileActions.clearDownload();status('Liga Mundial atualizada no projeto; salve o projeto para gravar.');});}
document.addEventListener('deluxe:megacup-open',refreshMegaCup);
// Um único trabalho pendente por aba, sempre com o projeto mais recente.
const pendingPanels=new Map();
function requestPanel(id,renderPanel){
 const panel=document.querySelector?.('[data-panel="'+id+'"]');
 if(panel?.hidden){pendingPanels.set(id,renderPanel);return;}
 pendingPanels.delete(id);
 renderPanel();
}
document.addEventListener('deluxe:panel-open',({detail:id})=>{
 const task=pendingPanels.get(id);
 if(task&&project)requestPanel(id,task);
});
function render(){
  refreshSpace();
  pendingPanels.clear();
  document.dispatchEvent?.(new CustomEvent('deluxe:editor-ready',{detail:!!(file&&project)}));
  if(project){ensureDeluxeTeamPhotos(project);ensureDeluxeTeamAbbreviations(project);migrateScreenAdjustments(project.changes);}
  renderOverview(document,project);
  renderImprovements();
  screenEditors.render();
  refreshMatchHuds();
  screenDesigns.render();
  screenAdjustments.render();
  openingEditors.render();
  scenarioEditor.render();
  refreshChampionship();
  refreshCupGroup();
  refreshCompetitionIntro();
  refreshCupBracket();
  refreshCompetitionPresentation();
  refreshLeagueTable();
  refreshMegaCup();
  let tacticsWarning='';
  try{tacticsEditor.render();}catch(error){tacticsWarning='As táticas contêm um valor incompatível: '+error.message+'. O projeto foi preservado; revise as táticas antes de gerar a ROM.';$('tacticsStatus').textContent=tacticsWarning;}
  if(!project)renderTextActions();
  for(const id of ['resetGroups','addStructureGroup','resetStructure','teamSelection'])$(id).disabled=!project;$('groupCards').replaceChildren();$('teamCards').replaceChildren();if(!project)$('teamSelection').replaceChildren();$('groupStatus').textContent='';$('newGroupPanel').hidden=true;$('applyPlusGroups').disabled=!project;
  for(const id of ['playerTeam','playerSelection','resetPlayer','resetPlayerTeam'])$(id).disabled=!project;
  if($('rosterTools'))$('rosterTools').hidden=!project;
  $('playerFields').replaceChildren();$('playerAppearance').replaceChildren();$('playerStatus').textContent='';if(!project){$('playerTeam').replaceChildren();$('playerSelection').replaceChildren();}
  for(const id of ['texts','stadiums','stadiumData','nativeTexts','cursorHelp','menuTexts','optionsTextFields','rulesTextFields','trainingTextFields','mainMenu','trainingHud','matchAnnouncements','matchStatistics','titleTexts','titlePalettes'])$(id).replaceChildren();
  for(const id of ['menuScale','menuSelection','resetMenu'])$(id).disabled=!project;
  if(!project){$('menuPreview').getContext('2d').clearRect(0,0,256,224);menuComparison?.setAvailable(false);$('menuStatus').textContent='';}
  $('title').value='';$('title').disabled=!project;$('resetTitle').disabled=!project;
  if(!project){renderSelectionScreen();titleComposer.render();renderSounds();return;}
  const {rom}=splitRom(file);
  requestPanel('sounds',renderSounds);
  requestPanel('players',renderPlayers);
  requestPanel('groups',renderGroups);
  requestPanel('teams',renderTeams);
  if($('screenSelectionPanel').hidden===false)renderSelectionScreen();
  renderTitleScreen(rom);
  renderNative(rom);
  renderMatchTexts(rom);
  renderMatchAnnouncementsEditor();
  renderMainMenu(rom);
  for(const item of PLUS_STRATEGY_TEXTS){const original=readPlusStrategyText(rom,item.id);textControl($('texts'),{scope:'texts',key:item.id,label:item.label,value:project.changes.strategyTexts[item.id]??original,original,validate:v=>encodePlusStrategyText(v),onChange:v=>{if(v===original)delete project.changes.strategyTexts[item.id];else project.changes.strategyTexts[item.id]=v;}});}
  renderTextActions();
  return tacticsWarning;
}
// A escolha é local. A montagem da ROM fica para a verificação explícita e a exportação.
const improvementControls=new Map();
const improvementGroups=[];
function updateImprovements(ids,checked){
 if(!file||!project)return;
 const selected=new Set(project.changes.improvements);
 for(const id of ids){
  if(checked)selected.add(id);else selected.delete(id);
 }
 project.changes.improvements=[...selected];
 for(const id of ids){
  const control=improvementControls.get(id);
  if(!control)continue;
  const {box,badge,item}=control,state=deluxeImprovementState(item,project);
  box.checked=checked;
  badge.className='improvement-status status-'+state.kind;
  badge.textContent=state.label;
 }
 for(const group of improvementGroups){
  group.button.disabled=group.ids.every(id=>selected.has(id)===group.checked);
 }
 if(ids.includes(SHIRT_NUMBER_COLOR_ID))requestPanel('teams',renderTeams);
 fileActions.clearDownload();
 status('Escolha salva no projeto. Use Verificar compatibilidade ou gere a ROM para validar.');
}
function validationButton(){
 const button=document.createElement('button');
 button.type='button';
 button.textContent='Verificar compatibilidade';
 button.disabled=!project;
 button.onclick=async()=>{
  const current=project,rom=file;
  if(!current||!rom)return;
  button.disabled=true;
  status('Verificando uma cópia do projeto…');
  try{
   await new Promise(resolve=>setTimeout(resolve,0));
   const snapshot=structuredClone(current);
   const signature=JSON.stringify(snapshot.changes);
   await buildDeluxeProject(rom,snapshot);
   if(project===current&&file===rom)status(signature===JSON.stringify(current.changes)?
    'Verificação concluída. A ROM pode ser gerada com as escolhas atuais.':
    'As escolhas mudaram durante a verificação. Verifique novamente.');
  }catch(error){if(project===current&&file===rom)status(error.message);}
  finally{button.disabled=false;}
 };
 return button;
}
function renderImprovements(){
 const root=$('improvements');root.replaceChildren();
 improvementControls.clear();improvementGroups.length=0;
 const summary=document.createElement('p');summary.className='improvements-project';summary.textContent=deluxeStructureSummary(project);root.append(summary);
 summary.append(document.createTextNode(" "),validationButton());
 for(const section of IMPROVEMENT_SECTIONS){
  const card=document.createElement('details'),heading=document.createElement('summary'),body=document.createElement('div'),description=document.createElement('p');card.className='card';card.open=true;heading.textContent=section.title;body.className='card-body improvements-list';description.className='help';description.textContent=section.description;body.append(description);card.append(heading,body);
  const ids=section.items.filter(item=>item.capability==='gameplay'&&item.status==='available').map(item=>item.id),actions=document.createElement('div');actions.className='preset-toolbar improvement-actions';
  for(const [checked,label] of [[true,'Marcar todos'],[false,'Desmarcar todos']]){const button=document.createElement('button');button.type='button';button.textContent=label;button.disabled=!project||!ids.length||ids.every(id=>project.changes.improvements.includes(id)===checked);if(ids.length)improvementGroups.push({button,checked,ids});button.onclick=()=>updateImprovements(ids,checked);actions.append(button);}if(!ids.length){const hint=document.createElement('small');hint.textContent='Este cartão não possui opções selecionáveis.';actions.append(hint);}body.append(actions);
  for(const item of section.items){const row=document.createElement('div'),title=document.createElement('strong'),badge=document.createElement('span'),detail=document.createElement('span'),state=deluxeImprovementState(item,project);row.className='improvement-row';row.setAttribute('data-improvement',item.id);title.textContent=item.label;badge.className='improvement-status status-'+state.kind;badge.textContent=state.label;detail.textContent=item.description;detail.className='improvement-description';const copy=document.createElement(item.capability==='gameplay'?'label':'div'),text=document.createElement('span');copy.className='improvement-copy';text.append(title,document.createTextNode(' - '),detail);if(item.capability==='gameplay'){const box=document.createElement('input');box.type='checkbox';box.checked=project?.changes?.improvements?.includes(item.id)??false;box.disabled=!project;box.setAttribute('aria-label',item.label);improvementControls.set(item.id,{box,badge,item});box.onchange=()=>updateImprovements([item.id],box.checked);copy.append(box);}copy.append(text);row.append(copy,badge);body.append(row);}
  root.append(card);
 }
}
renderImprovements();
$('rom').onchange=async()=>{
 const selected=$('rom').files[0];if(!selected)return;
 const token=++opening,pending=pendingProject;
 try{const bytes=new Uint8Array(await selected.arrayBuffer()),p=await createDeluxeProject(bytes);if(pending&&(pending.base?.sha256!==p.base.sha256||pending.base?.id!==p.base.id))throw Error('A ROM selecionada não corresponde à ROM-base registrada no projeto.');if(token!==opening)return;file=bytes;project=pending??p;pendingProject=null;showProjectRomRequest(false);fileActions.ready();fileActions.clearDownload();$('load').disabled=false;$('openProjectButton').disabled=false;const warning=render();status((pending?'Projeto Deluxe reaberto com a ROM selecionada.':'ROM Deluxe original reconhecida. Agora você pode abrir um projeto ou editar a ROM.')+(warning?' '+warning:''));}catch(error){if(token===opening)status(error.message+(pending?' O projeto continua aguardando a ROM correta. Clique em Abrir ROM para tentar novamente.':''));}finally{$('rom').value='';}
};
$('rom').addEventListener('cancel',()=>{if(pendingProject)status('Seleção de ROM cancelada. O projeto continua aguardando; clique em Abrir ROM para continuar.');});
$('load').onchange=async()=>{
 const selected=$('load').files[0];if(!selected)return;if(!file){status('Abra primeiro a ROM Deluxe original (USA).');$('load').value='';return;}const token=++opening;pendingProject=null;showProjectRomRequest(false);
 try{const p=JSON.parse(await selected.text());if(token!==opening)return;if(p?.schema!==DELUXE_SCHEMA||p.version!==1||!p.base||!p.changes)throw Error('Selecione um projeto do Editor Deluxe válido.');
 validateCompetitionSettings(p.changes);
 validateScreenDesigns(p.changes.screenDesigns);
 validateTitlePresentation(p.changes.titlePresentation);
 validateNativeTeamAbbreviations(p.changes.teamAbbreviations);
 validateScreenAdjustments(p.changes.screenAdjustments);
 const current=file,romProject=await createDeluxeProject(current);if(p.base?.sha256!==romProject.base.sha256||p.base?.id!==romProject.base.id)throw Error('A ROM aberta não corresponde à ROM-base registrada no projeto.');if(token!==opening||file!==current)return;project=p;fileActions.ready();fileActions.clearDownload();const warning=render();status('Projeto Deluxe reaberto.'+(warning?' '+warning:''));
 }catch(error){if(token===opening)status(error.message);}finally{$('load').value='';}
};
const fileActions=installProjectFileActions({
 saveButton:$('save'),exportButton:$('export'),downloadLink:$('projectDownloadLink'),feedback:$('fileActionFeedback'),getProject:()=>project,getFile:()=>file,build:buildDeluxeProject,prepareProject:ensureDeluxeTeamAbbreviations,onStatus:status,
 describeResult:(result,p)=>'ROM gerada · '+result.diff.changedBytes+' bytes alterados · '+spaceReport(result.openingSpace)+(result.expanded?(result.rom.length>=0x800000?'8 MB (Snes9x).':result.rom.subarray(0x380000+(result.rom.length%32768),0x3a0000+(result.rom.length%32768)).some(b=>b!==255)?'4 MB. Use o Snes9x para esta ROM.':'4 MB.'):'sem expansão.')+(p.changes.structure?' Estrutura experimental: '+p.changes.structure.teams.length+' equipes; valide no emulador.':'')+(result.expandedChampionshipEntryApplied?' Copa do Mundo: correção experimental de entrada das equipes ampliadas.':'')+(result.championshipApplied?' Copa do Mundo (32 equipes, quatro potes e oito grupos) aplicada; retomada por bateria. Valide no emulador.':'')+(result.competitionIntrosApplied?' Aberturas personalizadas aplicadas: '+[...(result.competitionIntrosApplied&4?['Copa do Mundo']:[]),...(result.competitionIntrosApplied&32?['Liga Mundial']:[])].join(', ')+'.':'')+(result.competitionPresentationsApplied?.length?' Apresentações aplicadas: '+result.competitionPresentationsApplied.map(id=>COMPETITION_PRESENTATIONS[id].title).join(', ')+'.':'')+(cupBracketVisualActive(p.changes)?(result.championshipApplied?' Composição do chaveamento aplicada.':' Composição do chaveamento salva; configure os quatro potes para aplicar.'):'')+(cupGroupVisualActive(p.changes)?(result.championshipApplied?' Composição da fase de grupos aplicada.':' Composição da fase de grupos salva; configure os quatro potes para aplicar.'):'')+(result.megaCupApplied?' Liga Mundial dinâmica aplicada (experimental); retomada por bateria. Valide no emulador.':'')+(leagueVisualActive(p.changes)?(result.megaCupApplied?' Composição das tabelas da Liga aplicada.':' Composição das tabelas da Liga salva; defina o formato para aplicar.'):'')+(result.pendingCompetitions?.length?' Configurações salvas, ainda não aplicadas na ROM: '+result.pendingCompetitions.join(', ')+'.':'')+(hasTitlePresentationDraft(p.changes)?' A nova apresentação do título permanece como rascunho.':'')+(p.changes.titleComposer&&!p.changes.titleComposer.prepared?' Composição do título não aplicada: use Implementar composição nativa na tela de título.':'')+(p.changes.selectionLayoutApplied?.gridLabels&&p.changes.screenDesigns?.['05']?.layout==='grade-destaque'?' Grade completa aplicada; valide no emulador.':'')+(pendingPriorityDesigns(p.changes,result.appliedMenuScreens).length?' Layouts visuais ainda não implementados: '+pendingPriorityDesigns(p.changes,result.appliedMenuScreens).map(id=>DESIGN_SCREEN_NAMES[id].title).join(', ')+'.':'')+(pendingMatchDesigns(p.changes).some(id=>!(id==='scoreboard'&&result.richHudApplied)&&!(id==='match-statistics'&&result.statisticsHeaderThemed))?' Layouts de partida com implementação incompleta: '+pendingMatchDesigns(p.changes).filter(id=>!(id==='scoreboard'&&result.richHudApplied)&&!(id==='match-statistics'&&result.statisticsHeaderThemed)).map(id=>DESIGN_SCREEN_NAMES[id].title).join(', ')+'.':'')+(result.statisticsTableApplied?(result.statisticsHeaderThemed?' Tabela de estatísticas aplicada; cores de cabeçalho e bordas aproximadas pela paleta SNES.':' Estrutura da tabela de estatísticas aplicada; verifique cores e tipografia.'):'')+(result.verticalScoreboardApplied?(result.richHudApplied?' Placar vertical aplicado com fontes independentes, transparência por dithering e formas adaptadas ao SNES.':result.digitalHudApplied?' Placar vertical com cores de texto/sombra e organização aplicadas; fundo e ajustes finos pendentes.':' Organização vertical do placar aplicada; ajustes de tema pendentes.'):'')+(result.digitalHudApplied?(result.richHudApplied?' Números digitais do relógio e atlas independente de gols aplicados.':' Números digitais aplicados ao atlas compartilhado de gols e relógio.'):'')+(result.liveClockApplied?' Relógio configurado aplicado.':'')+(result.appliedMenuScreens?.length?' Layouts aplicados: '+result.appliedMenuScreens.join(', ')+'. Valide no emulador.':'')+(p.changes.screenDesigns?.['05']&&isExperimentalScreenLayout('05',p.changes.screenDesigns['05'].layout)&&!(p.changes.screenDesigns['05'].layout==='grade-destaque'&&p.changes.selectionLayoutApplied?.gridLabels)?' Há um layout de seleção de equipes ainda não aplicado à ROM.':'')
});


installModuleTransfer({document,getProject:()=>project,getFile:()=>file,validate:buildDeluxeProject,commit:next=>{const previous=project;project=next;try{render();fileActions.clearDownload();}catch(error){project=previous;render();throw error;}},download,onStatus:status});

function updateChange(section,key,value,original){
 const entries=project.changes[section]??={};
 if(JSON.stringify(value)===JSON.stringify(original))delete entries[key];else entries[key]=value;
 if(!Object.keys(entries).length)delete project.changes[section];
 if(section==='matchStatistics')screenDesigns.draw('match-statistics');
}
function textControl(container,{label,value,original,multiline=false,validate,onChange,scope,key}){
 const row=document.createElement('label'),labelText=()=>typeof label==='function'?label():label;
 const caption=document.createTextNode(labelText());row.append(caption);
 const input=document.createElement(multiline?'textarea':'input');if(!multiline)input.type='text';
 if(multiline)input.rows=Math.min(10,original.split('\n').length+1);
 input.value=value;
 let updateField=()=>{};
 input.addEventListener('input',()=>{try{validate(input.value);input.setCustomValidity('');updateField(input.value);onChange(input.value);}catch(e){input.setCustomValidity(e.message);updateField(input.value,true);onChange(input.value);} });
 const reset=document.createElement('button');reset.type='button';reset.textContent='Restaurar original';
 reset.onclick=()=>{input.value=original;input.setCustomValidity('');updateField(original);onChange(original);};
 row.append(input,reset);
 const pt=textPt(scope,key);if(typeof pt==='string'){const button=document.createElement('button');button.type='button';button.textContent='Português';button.onclick=()=>{const value=textPt(scope,key);try{validate(value);input.value=value;input.setCustomValidity('');updateField(value);onChange(value);}catch(e){input.setCustomValidity(e.message);status(e.message);}};row.append(button);}
 container.append(row);
 let invalid=false;try{validate(value);}catch(e){invalid=true;input.setCustomValidity(e.message);}
 updateField=attachTextField(row,container,{label:labelText(),key,original,value,portuguese:pt,invalid});
 row.syncTextValue=value=>{input.value=value;let invalid=false;try{validate(value);input.setCustomValidity('');}catch(e){invalid=true;input.setCustomValidity(e.message);}updateField(value,invalid);};
 row.revalidateText=()=>{caption.nodeValue=labelText();row.textWorkspaceField.label=caption.nodeValue;row.textWorkspaceField.portuguese=textPt(scope,key);let invalid=false;try{validate(input.value);input.setCustomValidity('');}catch(e){invalid=true;input.setCustomValidity(e.message);}updateField(input.value,invalid);};
}
const bgrToHex=v=>'#'+[0,5,10].map(shift=>Math.round(((v>>shift)&31)*255/31).toString(16).padStart(2,'0')).join('');
const hexToBgr=hex=>[1,3,5].reduce((v,at,i)=>v|(Math.round(parseInt(hex.slice(at,at+2),16)*31/255)<<(i*5)),0);
function renderNative(rom){
 $('title').value=project.changes.internalTitle??project.base.title;
 for(const section of DELUXE_MENU_SECTIONS){
  if(screenEditors.ownsSection(section.id))continue;
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=section.title+' · '+section.fields.length+' campos';details.append(summary);const priorityPage=section.id==='options-native'?'options':section.id==='rules-native'?'rules':section.id==='training-native'?'training':null;(priorityPage?$(priorityPage+'TextFields'):$('menuTexts')).append(details);
  for(const f of section.fields){
   if(section.id==='scenario-native'&&Array.from({length:12},(_,i)=>[scenarioHeaderId(i),scenarioDescriptionId(i)]).flat().includes(f[0]))continue;
   const original=f[1],segments=f[3].pool.segments;
   textControl(details,{scope:'menuTexts',key:section.id+'/'+f[0],label:()=> (f[3].label??f[0])+' · '+menuFieldCapacityLabel(section.id,f,project.changes),value:project.changes.menuTexts?.[section.id]?.[f[0]]??original,original,multiline:segments.length>1,validate:v=>validateMenuTextField(section.id,f,v,project.changes),onChange:v=>{
    const menus=project.changes.menuTexts??={},entries=menus[section.id]??={};
    if(v===original)delete entries[f[0]];else entries[f[0]]=v;
    if(!Object.keys(entries).length)delete menus[section.id];
    if(!Object.keys(menus).length)delete project.changes.menuTexts;
    if(priorityPage==='training'){screenDesigns.draw('training-mode');screenDesigns.draw('training-practice');}else if(priorityPage)screenDesigns.draw(priorityPage);
   }});
  }
  const actions=document.createElement('div');actions.className='preset-toolbar';addPresetButtons(actions,section.id);details.append(actions);
 }
 for(const f of NATIVE_SCREEN_TEXT_FIELDS){
  const original=readNativeField(rom,f);
  textControl($('nativeTexts'),{scope:'nativeTexts',key:String(f.pc),label:f.name+' · até '+f.capacity+' caracteres',value:project.changes.nativeTexts?.[f.pc]??original,original,validate:v=>encodeNativeField(v,f),onChange:v=>updateChange('nativeTexts',String(f.pc),v,original)});
 }
 for(const f of CURSOR_HELP_FIELDS){
  const original=readCursorHelp(rom,f),details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=f[3].label??f[0];details.append(summary);$('cursorHelp').append(details);
  textControl(details,{scope:'cursorHelp',key:f[0],label:'Instrução',value:project.changes.cursorHelp?.[f[0]]??original,original,multiline:true,validate:v=>encodeCursorText(f,v),onChange:v=>updateChange('cursorHelp',f[0],v,original)});
 }
 renderStadiums(rom);
}
let activeStadium=0;
function renderStadiums(rom){
 const stadiums=readStadiums(rom),root=$('stadiums');root.replaceChildren();if(!stadiums.length)return;activeStadium=Math.min(activeStadium,stadiums.length-1);const stadium=stadiums[activeStadium];
 const card=document.createElement('article'),header=document.createElement('div'),heading=document.createElement('div'),summary=document.createElement('strong'),count=document.createElement('small'),body=document.createElement('div');card.className='card';header.className='group-navigation';heading.className='group-navigation-title';heading.setAttribute('aria-live','polite');summary.textContent=stadium.name;count.textContent=(activeStadium+1)+' / '+stadiums.length;heading.append(summary,count);
 function arrow(step,label,symbol){const button=document.createElement('button');button.type='button';button.textContent=symbol;button.setAttribute('aria-label',label);button.title=label;button.disabled=stadiums.length<2;button.onclick=()=>{activeStadium=(activeStadium+step+stadiums.length)%stadiums.length;renderStadiums(rom);};return button;}
 header.append(arrow(-1,'Estádio anterior','←'),heading,arrow(1,'Próximo estádio','→'));body.className='card-body';card.append(header,body);
 const dataRoot=$('stadiumData');dataRoot.replaceChildren();const info=document.createElement('article'),infoHeader=document.createElement('div'),infoHeading=document.createElement('div'),infoName=document.createElement('strong'),infoCount=document.createElement('small'),infoBody=document.createElement('div');info.className='card';infoHeader.className='group-navigation';infoHeading.className='group-navigation-title';infoName.textContent=stadium.name;infoCount.textContent=count.textContent;infoHeading.append(infoName,infoCount);infoHeader.append(arrow(-1,'Estádio anterior','←'),infoHeading,arrow(1,'Próximo estádio','→'));infoBody.className='card-body stadium-data-body';info.append(infoHeader,infoBody);dataRoot.append(info);
 try{const data=readDeluxeStadiumData(rom,stadium.id),canvas=document.createElement('canvas'),image=document.createElement('figure'),caption=document.createElement('figcaption'),dimensions=document.createElement('div');canvas.width=data.imageWidth;canvas.height=data.imageHeight;canvas.setAttribute('aria-label','Imagem original · '+stadium.name);const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);pixels.data.set(data.rgba);ctx.putImageData(pixels,0,0);caption.textContent='Imagem original do jogo';image.append(canvas,caption);dimensions.className='stadium-dimensions';for(const [label,value]of [['Comprimento',data.length],['Largura',data.width]]){const item=document.createElement('div'),title=document.createElement('small'),amount=document.createElement('strong');title.textContent=label;amount.textContent=value+' yd · '+(value*0.9144).toFixed(1).replace('.',',')+' m';item.append(title,amount);dimensions.append(item);}infoBody.append(image,dimensions);}catch(error){infoBody.textContent=error.message;}
 const unitLabel=document.createElement('label'),unitControl=document.createElement('input');unitLabel.className='stadium-unit-toggle';unitControl.type='checkbox';unitControl.checked=project.changes.stadiumUnits==='meters';unitControl.onchange=()=>{if(unitControl.checked)project.changes.stadiumUnits='meters';else delete project.changes.stadiumUnits;screenEditors.render();};unitLabel.append(unitControl,document.createTextNode(' Exibir medidas em metros no jogo (todos os estádios)'));info.append(unitLabel);
 const palette=document.createElement('div');palette.className='palette';body.append(palette);
  const colors=(project.changes.stadiums?.[stadium.id]??stadium.colors).slice();
  colors.forEach((v,i)=>{const label=document.createElement('label');label.textContent=String(i+1);const input=document.createElement('input');input.type='color';input.value=bgrToHex(v);input.setAttribute('aria-label',stadium.name+' cor '+(i+1));input.oninput=()=>{colors[i]=hexToBgr(input.value);updateChange('stadiums',String(stadium.id),colors.slice(),stadium.colors);};label.append(input);palette.append(label);});
  const reset=document.createElement('button');reset.type='button';reset.textContent='Restaurar cores originais';reset.onclick=()=>{updateChange('stadiums',String(stadium.id),stadium.colors,stadium.colors);renderStadiums(rom);};body.append(reset);root.append(card);
}
$('title').oninput=()=>{if($('title').value===project.base.title)delete project.changes.internalTitle;else project.changes.internalTitle=$('title').value;};
$('resetTitle').onclick=()=>{delete project.changes.internalTitle;render();};

function updateMenu(id,value){
 const menu=project.changes.mainMenu??={texts:{},scale:80};
 if(id==='scale')menu.scale=value;
 else if(value===PLUS_MAIN_MENU_ORIGINAL[id])delete menu.texts[id];else menu.texts[id]=value;
 if(!Object.keys(menu.texts).length&&menu.scale===80)delete project.changes.mainMenu;
 drawMenu();
}
const menuOriginal=document.createElement('canvas');
menuOriginal.width=256;menuOriginal.height=224;
const menuComparison=$('menuPreview').parentElement?installPreviewComparison($('menuPreview'),menuOriginal,{label:'Original · simulação do menu',comparisonOnly:true}):null;
function drawMenu(){if(!screenDesigns.draw('01'))drawNativeMenu('optimized');}
function drawNativeMenu(mode){
 if(!project)return false;
 try{
  const preview=mode==='experimental'?null:deluxeMainMenuScene(splitRom(file).rom,mode==='original'?undefined:project.changes.mainMenu,Number($('menuSelection').value||0));
  const context=$('menuPreview').getContext('2d'),frame=context.createImageData(256,224);
  if(preview){frame.data.set(preview.rgba);context.putImageData(frame,0,0);}
  if(menuComparison){const originalContext=menuOriginal.getContext('2d'),originalFrame=originalContext.createImageData(256,224);originalFrame.data.set(deluxeMainMenuScene(splitRom(file).rom,undefined,Number($('menuSelection').value||0)).rgba);originalContext.putImageData(originalFrame,0,0);menuComparison.setAvailable(true);menuComparison.setComparisonEnabled(mode!=='original');menuComparison.setPreviewLabel(mode==='original'?'Original · ROM-base':'Prévia do projeto');}
  if(mode!=='original'&&mode!=='experimental')Array.from($('menuSelection').children).forEach((option,i)=>option.textContent=(project.changes.mainMenu?.texts?.[PLUS_MAIN_MENU_IDS[i]]??PLUS_MAIN_MENU_ORIGINAL[PLUS_MAIN_MENU_IDS[i]]).replace(/\n/g,' '));
  $('menuStatus').textContent=mode==='experimental'?'':preview.regions.length?'Prévia atualizada. O menu cabe no espaço original.':'Menu original preservado.';
  return true;
 }catch(error){$('menuStatus').textContent='Menu não pode ser gerado: '+error.message+'. A prévia mantém a última versão válida.';return true;}
}
function renderMainMenu(){
 $('menuSelection').replaceChildren();
 PLUS_MAIN_MENU_IDS.forEach((id,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=PLUS_MAIN_MENU_ORIGINAL[id];$('menuSelection').append(option);
  textControl($('mainMenu'),{scope:'mainMenu',key:id,label:PLUS_MAIN_MENU_ORIGINAL[id],value:project.changes.mainMenu?.texts?.[id]??PLUS_MAIN_MENU_ORIGINAL[id],original:PLUS_MAIN_MENU_ORIGINAL[id],multiline:true,validate:()=>{},onChange:value=>updateMenu(id,value)});
 });
 $('menuSelection').value='0';$('menuScale').value=project.changes.mainMenu?.scale??80;drawMenu();
}
$('menuScale').oninput=()=>updateMenu('scale',Number($('menuScale').value));
$('menuSelection').onchange=drawMenu;
$('resetMenu').onclick=()=>{delete project.changes.mainMenu;render();};

let audioRequest=0,visibleSounds=[];
const soundWorkspace=installSoundWorkspace($('soundSelection'),()=>{renderSounds();$('soundStatus').textContent='';},direction=>{const index=visibleSounds.findIndex(s=>s.id===$('soundSelection').value);const next=visibleSounds[index+direction];if(!next)return;$('soundSelection').value=next.id;$('soundSelection').onchange();});
function stopAudio(){audioRequest++;if(audioSource){const source=audioSource;audioSource=null;source.stop();}$('soundStatus').textContent='';}
import {installJapanAudio} from './japan-audio.mjs';
const renderJapanAudio=installJapanAudio(()=>project,async samples=>{
 stopAudio();await startAudio(samples,audioRequest,'Prévia da voz japonesa.');
},stopAudio);
function renderSounds(){
 renderJapanAudio();
 stopAudio();
 for(const id of ['soundSelection','soundRate','soundFile','playOriginal','playSound','stopSound','downloadSound','downloadWav','resetSound','resetAllSounds','playGalvao','useGalvao','allGalvao','playFb96','useFb96','allFb96'])$(id).disabled=!project;
 if(!project){visibleSounds=[];soundWorkspace.update([],SOUND_SLOTS,{},'',false);$('soundSelection').replaceChildren();$('soundInfo').textContent='';$('soundStatus').textContent='';return;}
 const previous=$('soundSelection').value;$('soundSelection').replaceChildren();
 visibleSounds=filterSounds(SOUND_SLOTS,project.changes.sounds,soundWorkspace.query,soundWorkspace.kind,soundWorkspace.source);
 for(const s of visibleSounds){const option=document.createElement('option');option.value=s.id;option.textContent=soundLabel(s)+(project.changes.sounds?.[s.id]?' •':'');$('soundSelection').append(option);}
 $('soundSelection').value=visibleSounds.some(s=>s.id===previous)?previous:visibleSounds[0]?.id??'';
 for(const id of ['soundSelection','soundRate','soundFile','playOriginal','playSound','stopSound','downloadSound','downloadWav','resetSound','playGalvao','useGalvao','playFb96','useFb96'])$(id).disabled=!visibleSounds.length;
 updateSoundInfo();
}
function updateSoundInfo(){
 if(!project)return;const id=$('soundSelection').value;
 soundWorkspace.update(visibleSounds,SOUND_SLOTS,project.changes.sounds,id,true);
 if(!id){$('soundInfo').textContent='Nenhum som corresponde aos filtros.';return;}
 const base=splitRom(file).rom,original=originalSound(base,id),current=selectedSound(base,id,project.changes.sounds);
 $('soundInfo').textContent=current.length+' de '+original.length+' bytes · '+(project.changes.sounds?.[id]?.source==='fb96'?'FB96':project.changes.sounds?.[id]?.source==='galvao'?'Galvão':project.changes.sounds?.[id]?'amostra substituída':'original');
 soundWorkspace.draw(decodeBrrPreview(original),decodeBrrPreview(current),original.length,current.length,Number($('soundRate').value)||10300);
}
async function startAudio(samples,request,label){
 const Context=window.AudioContext??window.webkitAudioContext;if(!Context)throw Error('Reprodução não suportada neste navegador');
 audioContext??=new Context();await audioContext.resume();if(request!==audioRequest)return;
 const buffer=audioContext.createBuffer(1,samples.length,Number($('soundRate').value));buffer.copyToChannel(samples,0);
 const source=audioContext.createBufferSource();source.buffer=buffer;source.connect(audioContext.destination);audioSource=source;
 source.onended=()=>{if(audioSource===source){audioSource=null;$('soundStatus').textContent='Reprodução concluída.';}};
 source.start();$('soundStatus').textContent=label;
}
async function playAudio(original){
 try{stopAudio();const request=audioRequest,base=splitRom(file).rom,id=$('soundSelection').value,bytes=original?originalSound(base,id):selectedSound(base,id,project.changes.sounds),samples=decodeBrrPreview(bytes);
 await startAudio(samples,request,'Reproduzindo prévia aproximada.');
 }catch(error){$('soundStatus').textContent=error.message;}
}
$('soundSelection').onchange=()=>{stopAudio();updateSoundInfo();$('soundStatus').textContent='';};
$('soundRate').onchange=()=>{stopAudio();updateSoundInfo();};
$('playOriginal').onclick=()=>playAudio(true);$('playSound').onclick=()=>playAudio(false);$('stopSound').onclick=stopAudio;
$('soundFile').onchange=async()=>{
 const current=file,p=project,id=$('soundSelection').value;
 try{const selected=$('soundFile').files[0];if(!selected)return;const base=splitRom(current).rom,limit=originalSound(base,id).length;
 let bytes,info;
 if(selected.name?.toLowerCase().endsWith('.brr')||!selected.name){
  if(selected.size>limit)throw Error('Amostra excede o espaço original de '+limit+' bytes');
  bytes=new Uint8Array(await selected.arrayBuffer());info='Arquivo BRR importado.';
 }else{
  const Context=window.AudioContext??window.webkitAudioContext;if(!Context)throw Error('Conversão de áudio indisponível neste navegador');
  audioContext??=new Context();$('soundStatus').textContent='Convertendo áudio…';
  const decoded=await audioContext.decodeAudioData(await selected.arrayBuffer()),prepared=prepareAudio(Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i)),decoded.sampleRate);
  bytes=encodeBrr(prepared.samples,limit);info=selected.name+' · '+prepared.originalDuration.toFixed(2)+' s → '+prepared.duration.toFixed(2)+' s após remover silêncio · '+bytes.length+'/'+limit+' bytes BRR. Sem acelerar a fala.';
 }
 const entry=soundEntry(base,id,bytes);
 if(file!==current||project!==p)return;
 const original=originalSound(base,id);if(bytes.length===original.length&&bytes.every((b,i)=>b===original[i]))delete project.changes.sounds?.[id];else (project.changes.sounds??={})[id]=entry;
 renderSounds();$('soundStatus').textContent=info+' Salve o projeto ou gere a ROM para aplicar.';
 }catch(error){$('soundStatus').textContent=error.message;}finally{$('soundFile').value='';}
};
$('downloadSound').onclick=()=>{try{const id=$('soundSelection').value;download(selectedSound(splitRom(file).rom,id,project.changes.sounds),id+'.brr','application/octet-stream');}catch(error){$('soundStatus').textContent=error.message;}};
$('resetSound').onclick=()=>{stopAudio();delete project.changes.sounds?.[$('soundSelection').value];renderSounds();$('soundStatus').textContent='Amostra original restaurada.';};

$('downloadWav').onclick=()=>{try{const id=$('soundSelection').value,samples=decodeBrrPreview(selectedSound(splitRom(file).rom,id,project.changes.sounds));download(pcmToWav(samples),id+'.wav','audio/wav');}catch(error){$('soundStatus').textContent=error.message;}};
$('resetAllSounds').onclick=()=>{stopAudio();delete project.changes.sounds;renderSounds();$('soundStatus').textContent='Todos os sons originais foram restaurados.';};

const soundPresets={
 galvao:{label:'Galvão',file:'galvao-samples.json',choices:galvaoSoundChoices},
 fb96:{label:'FB96',file:'fb96-samples.json',choices:fb96SoundChoices},
};
const presetPromises={};
async function soundReference(source){
 const preset=soundPresets[source];
 if(!presetPromises[source])presetPromises[source]=fetch('/deluxe-editor/'+preset.file).then(async response=>{if(!response.ok)throw Error('Não foi possível carregar '+preset.label);return response.json();}).catch(error=>{delete presetPromises[source];throw error;});
 return presetPromises[source];
}
async function applySoundPreset(source,all){
 const current=file,p=project,id=$('soundSelection').value,preset=soundPresets[source];
 try{const reference=await soundReference(source),base=splitRom(current).rom,values=preset.choices(base,reference,all?undefined:[id]);
 if(project!==p||file!==current)return;
 stopAudio();project.changes.sounds={...project.changes.sounds,...values};renderSounds();$('soundStatus').textContent=preset.label+(all?' aplicado aos 74 sons catalogados.':' aplicado ao som selecionado.')+' Salve o projeto ou gere a ROM.';
 }catch(error){$('soundStatus').textContent=error.message;}
}
async function previewSoundPreset(source){
 const p=project,current=file,id=$('soundSelection').value,preset=soundPresets[source];
 stopAudio();const request=audioRequest;
 try{const reference=await soundReference(source);if(project!==p||file!==current||request!==audioRequest)return;
 const choices=preset.choices(splitRom(current).rom,reference,[id]),samples=decodeBrrPreview(selectedSound(splitRom(current).rom,id,choices));
 await startAudio(samples,request,'Reproduzindo prévia '+preset.label+'.');
 }catch(error){$('soundStatus').textContent=error.message;}
}
for(const [source,suffix]of [['galvao','Galvao'],['fb96','Fb96']]){
 $('use'+suffix).onclick=()=>applySoundPreset(source,false);$('all'+suffix).onclick=()=>applySoundPreset(source,true);$('play'+suffix).onclick=()=>previewSoundPreset(source);
}

function renderMatchTexts(rom){
 for(const [section,fields]of [['trainingHud',TRAINING_HUD_FIELDS],['matchStatistics',MATCH_STATISTICS_FIELDS]]){
  for(const f of fields){const [id,original]=f;
   textControl($(section),{scope:section,key:id,label:original,value:project.changes[section]?.[id]??original,original,validate:v=>{if(section==='trainingHud')encodeTrainingHud(f,v);else renderMatchStatistics({[id]:v},rom);},onChange:v=>updateChange(section,id,v,original)});
  }
 }
}

function renderMatchAnnouncementsEditor(){
 const host=$('matchAnnouncements');host.replaceChildren();
 const views=[];
 function redraw(){try{const rendered=renderMatchAnnouncements(project.changes.matchAnnouncements??{});for(const [index,canvas,info]of views){const ctx=canvas.getContext('2d'),data=ctx.createImageData(256,32);data.data.set(announcementPreview(rendered,index));ctx.putImageData(data,0,0);const requested=project.changes.matchAnnouncements?.[MATCH_ANNOUNCEMENTS[index][0]]??MATCH_ANNOUNCEMENTS[index][1];info.textContent=rendered.texts[index]===requested.toUpperCase()?'':`Na ROM: ${rendered.texts[index]}`;}$('matchAnnouncementsStatus').textContent='Prévia dos gráficos que serão exportados.';}catch(error){$('matchAnnouncementsStatus').textContent=error.message;}}
 for(const [index,[id,original]]of MATCH_ANNOUNCEMENTS.entries()){
  const card=document.createElement('div');card.className='announcement-card';
  textControl(card,{scope:'matchAnnouncements',key:id,label:original,value:project.changes.matchAnnouncements?.[id]??original,original,validate:v=>renderMatchAnnouncements({...project.changes.matchAnnouncements,[id]:v}),onChange:v=>{updateChange('matchAnnouncements',id,v,original);redraw();}});
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=32;canvas.className='announcement-preview';canvas.setAttribute('aria-label',`Prévia de ${original}`);const info=document.createElement('p');info.className='hint';card.append(canvas,info);host.append(card);views.push([index,canvas,info]);
 }redraw();
}

function titleChange(kind,id,value,original){
 const title=project.changes.titleScreen??={},items=title[kind]??={};
 if(JSON.stringify(value)===JSON.stringify(original))delete items[id];else items[id]=value;
 if(!Object.keys(items).length)delete title[kind];if(!Object.keys(title).length)delete project.changes.titleScreen;
}
function renderTitleScreen(rom){
 for(const id of ['titleTexts','titlePalettes','titleTextsActions'])$(id).replaceChildren();
 for(const f of TITLE_TEXT_FIELDS){const original=readTitleText(rom,f);textControl($('titleTexts'),{scope:'titleTexts',key:f.id,label:f.label+' · até '+f.count+' letras',value:project.changes.titleScreen?.texts?.[f.id]??original,original,validate:v=>validateTitleText(v,f),onChange:v=>{try{validateTitleText(v,f);}catch{return;}titleChange('texts',f.id,v,original);const chars=[...v.normalize('NFC').toUpperCase()];for(const c of chars){if(c===' '||TITLE_SUPPORTED_CHARACTERS.includes(c)||TITLE_FONT_ROWS[c])continue;const canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;const ctx=canvas.getContext('2d');ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(c,4,4);const data=ctx.getImageData(0,0,8,8).data,rows=Array.from({length:8},(_,y)=>Array.from({length:8},(_,x)=>data[(y*8+x)*4+3]>48?1<<(7-x):0).reduce((a,b)=>a|b,0));const title=project.changes.titleScreen??={};(title.fontGlyphs??={})[c]=rows;}titleComposer.renderPreview();}});}
 const hint=document.createElement('p');hint.className='hint';hint.textContent='Letras, números, acentos e símbolos são aceitos. A fonte é gerada ao salvar. Limites: 29 e 18 caracteres visíveis; até 31 caracteres diferentes nas duas linhas.';$('titleTexts').append(hint);
 for(const p of readTitlePalettes(rom)){
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=p.label;details.append(summary);const palette=document.createElement('div');palette.className='palette';details.append(palette);
  const colors=(project.changes.titleScreen?.palettes?.[p.id]??p.colors).slice();
  colors.forEach((v,i)=>{const label=document.createElement('label');label.textContent=String(i+1);const input=document.createElement('input');input.type='color';input.value=bgrToHex(v);input.setAttribute('aria-label',p.label+' cor '+(i+1));input.oninput=()=>{colors[i]=hexToBgr(input.value);titleChange('palettes',p.id,colors.slice(),p.colors);drawTitleLogo();};label.append(input);palette.append(label);});
  const reset=document.createElement('button');reset.textContent='Restaurar cores originais';reset.onclick=()=>{titleChange('palettes',p.id,p.colors,p.colors);render();};details.append(reset);$('titlePalettes').append(details);
 }
 try{drawTitleLogo();}catch(error){$('titleComposerRomStatus').textContent='Não foi possível desenhar a prévia: '+error.message;}
}

function drawTitleLogo(){titleComposer.render();}

function option(parent,value,label){const o=document.createElement('option');o.value=String(value);o.textContent=label;parent.append(o);}
const updateRosterTools=installRosterTools({getProject:()=>project,getFile:()=>file,onCommit:next=>{try{const base=playerBase();applyDeluxePlayers(base.slice(),base,next,usesLongNames(project.changes));project.changes.players=next;renderPlayers();$('playerStatus').textContent='Alterações aplicadas ao elenco. Salve ou gere a ROM.';}catch(e){$('playerStatus').textContent=e.message;}},onSelect:slot=>{$('playerSelection').value=String(slot);renderPlayers();},onTeam:team=>{$('playerTeam').value=String(team);$('playerSelection').value='0';renderPlayers();},onStatus:message=>$('playerStatus').textContent=message,download});
function renderPlayers(){
 if(!project)return;const base=playerBase(),names=teamNames(),team=Math.min(Number($('playerTeam').value)||0,names.length-1),player=Number($('playerSelection').value)||0;
 $('playerCount').textContent=names.length+' equipes · 20 jogadores';$('playerTeam').replaceChildren();names.forEach((label,i)=>option($('playerTeam'),i,label));$('playerTeam').value=team;
 $('playerSelection').replaceChildren();for(let i=0;i<20;i++){const p=readDeluxePlayer(base,team,i,project.changes.players);option($('playerSelection'),i,(i+1)+' · '+p.name+' · Nº '+p.jersey);}$('playerSelection').value=player;
 $('playerFields').replaceChildren();const p=readDeluxePlayer(base,team,player,project.changes.players),original=readDeluxePlayer(base,team,player),id=team+':'+player;
 function change(edit){const next=structuredClone(project.changes.players??{});next[id]=edit;return next;}
 function commit(next,redraw=true){try{applyDeluxePlayers(base.slice(),base,next,usesLongNames(project.changes));project.changes.players=next;$('playerStatus').textContent='Alterações aplicadas ao projeto. Salve ou gere a ROM.';if(redraw)renderPlayers();return true;}catch(e){$('playerStatus').textContent=e.message;return false;}}
 function control(label,value,type,onChange,min,max){const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;input.type=type;input.value=value;if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(type==='number')input.step=1;else input.maxLength=usesLongNames(project.changes)?12:8;input.onchange=()=>{const ok=onChange(type==='number'?Number(input.value):input.value);if(!ok)input.value=value;};l.append(input);$('playerFields').append(l);return input;}
 control(usesLongNames(project.changes)?'Nome · até 12 caracteres':'Nome · até 8 caracteres; centralizado na ROM',p.name,'text',v=>commit(change({...project.changes.players?.[id],name:v})));
 control('Número da camisa',p.jersey,'number',v=>{try{return commit(planDeluxeJerseySwap(base,project.changes.players??{},team,player,v));}catch(e){$('playerStatus').textContent=e.message;return false;}},1,99);
 const l=document.createElement('label'),select=document.createElement('select');l.textContent='Posição natural';PLAYER_POSITIONS.forEach((label,i)=>{if(p.isGoalkeeper?i===1:i!==1)option(select,i,label);});select.value=p.naturalPosition;select.disabled=p.isGoalkeeper;select.onchange=()=>{if(!commit(change({...project.changes.players?.[id],naturalPosition:Number(select.value)})))select.value=p.naturalPosition;};l.append(select);$('playerFields').append(l);
 for(const [key,label]of Object.entries(PLAYER_SKILLS)){
  const next=v=>change({...project.changes.players?.[id],skills:{...project.changes.players?.[id]?.skills,[key]:v}}),input=control(label,p.skills[key],'number',v=>commit(next(v)),1,10),row=Array.from($('playerFields').children).at(-1),range=document.createElement('input');row.className='skill-field';range.type='range';range.min=1;range.max=10;range.step=1;range.value=p.skills[key];range.setAttribute('aria-label',label);input.setAttribute('aria-label',label+' valor');
  range.oninput=()=>{const v=Number(range.value);if(commit(next(v),false)){input.value=v;input.setCustomValidity('');}};input.oninput=()=>{const v=Number(input.value);if(Number.isInteger(v)&&v>=1&&v<=10){range.value=v;input.setCustomValidity('');commit(next(v),false);}else input.setCustomValidity('Use um inteiro de 1 a 10');};row.append(range);
 }
 renderPlayerAppearancePanel($('playerAppearance'),{base:splitRom(file).rom,project,team,player,raw:p.appearanceRaw,name:p.name,onChange:next=>{try{applyDeluxePlayers(base.slice(),base,next.changes.players,usesLongNames(next.changes));project=next;renderPlayers();$('playerStatus').textContent='Aparência atualizada no projeto. Salve o projeto ou gere a ROM.';}catch(e){$('playerStatus').textContent=e.message;}},onHairChange:async edits=>{const current=project,rom=file,signature=JSON.stringify(current.changes),next=structuredClone(current);if(Object.keys(edits).length)next.changes.hairSpriteEdits=structuredClone(edits);else delete next.changes.hairSpriteEdits;await buildDeluxeProject(rom,next);if(project!==current||file!==rom||JSON.stringify(current.changes)!==signature)throw Error('O projeto mudou durante a aplicação. Repita a ação.');project=next;renderPlayers();$('playerStatus').textContent='Desenho do cabelo aplicado ao projeto e compilado com sucesso. Salve o projeto.';},onStatus:message=>$('playerStatus').textContent=message});
 $('resetPlayer').onclick=()=>{const next=structuredClone(project.changes.players??{}),current=readDeluxePlayer(base,team,player,next);if(current.jersey!==original.jersey){const swapped=planDeluxeJerseySwap(base,next,team,player,original.jersey);delete swapped[id];commit(swapped);}else{delete next[id];commit(next);}};
 $('resetPlayerTeam').onclick=()=>{const next=structuredClone(project.changes.players??{});for(let i=0;i<20;i++)delete next[team+':'+i];commit(next);};
 updateRosterTools({base,team,player,names});
}
$('playerTeam').onchange=()=>{$('playerSelection').value=0;renderPlayers();$('playerStatus').textContent='';};
$('playerSelection').onchange=()=>{renderPlayers();$('playerStatus').textContent='';};

let activeGroup=0;
function renderGroups(){
 $('applyPlusGroups').disabled=!project;if(!project)return;const groups=(project.changes.structure?structureGroupRows(project.changes.structure):undefined)??project.changes.groups??readDeluxeGroups(splitRom(file).rom);$('addStructureGroup').disabled=groups.length>=9;$('groupCards').replaceChildren();
 activeGroup=Math.min(activeGroup,groups.length-1);
 groups.forEach((group,g)=>{if(g!==activeGroup)return;const card=document.createElement('article'),header=document.createElement('div'),summary=document.createElement('strong'),body=document.createElement('div');card.className='card';header.className='group-navigation';summary.textContent=deluxeGroupView(splitRom(file).rom,project)[g].name;body.className='card-body group-fields';
 const arrow=(step,label,symbol)=>{const button=document.createElement('button');button.type='button';button.textContent=symbol;button.setAttribute('aria-label',label);button.title=label;button.disabled=groups.length<2;button.onclick=()=>{activeGroup=(g+step+groups.length)%groups.length;renderGroups();};return button;};
 const heading=document.createElement('div'),count=document.createElement('small');heading.className='group-navigation-title';heading.setAttribute('aria-live','polite');count.textContent=(g+1)+' / '+groups.length;heading.append(summary,count);header.append(arrow(-1,'Grupo anterior','←'),heading,arrow(1,'Próximo grupo','→'));card.append(header,body);
 const hideLabel=document.createElement('label'),hide=document.createElement('input');hideLabel.className='group-title-field';hideLabel.style.gridColumn='1 / -1';hide.type='checkbox';hide.checked=(project.changes.hiddenGroups??[]).includes(g);hideLabel.append(hide,document.createTextNode(' Inibir este grupo no jogo'));hide.onchange=()=>{const next=structuredClone(project),hidden=new Set(next.changes.hiddenGroups??[]);if(hide.checked)hidden.add(g);else hidden.delete(g);if(hidden.size)next.changes.hiddenGroups=[...hidden].sort((a,b)=>a-b);else delete next.changes.hiddenGroups;try{validateHiddenGroups(next,splitRom(file).rom);project=next;renderGroups();$('groupStatus').textContent=hide.checked?'Grupo inibido na seleção do jogo. Dados preservados.':'Grupo reativado.';}catch(e){hide.checked=!hide.checked;$('groupStatus').textContent=e.message;}};body.append(hideLabel);if(hide.checked)count.textContent+=' · Inibido';
 {const l=document.createElement('label'),input=document.createElement('input');l.className='group-title-field';l.textContent='Nome do grupo' ;input.value=summary.textContent;input.maxLength=32;input.onchange=()=>{if(!input.value.trim()){input.value=summary.textContent;return;}const holder=project.changes.structure??project.changes,key=project.changes.structure?'labels':'groupLabels';holder[key]??=deluxeGroupView(splitRom(file).rom,project).map(row=>row.name);holder[key][g]=input.value.trim();summary.textContent=input.value=holder[key][g];};l.append(input);body.append(l);}
 const swapLabel=document.createElement('label'),swap=document.createElement('select');swapLabel.className='group-title-field';swapLabel.textContent='Trocar grupo de posição';option(swap,'','Escolha outro grupo…');deluxeGroupView(splitRom(file).rom,project).forEach((row,i)=>{if(i!==g)option(swap,i,row.name);});swap.onchange=()=>{if(swap.value==='')return;try{project=swapDeluxeProjectGroups(splitRom(file).rom,project,g,Number(swap.value));renderGroups();$('groupStatus').textContent='Grupos trocados. Elencos e edições das equipes preservados.';}catch(e){$('groupStatus').textContent=e.message;}};swapLabel.append(swap);body.append(swapLabel);
 group.forEach((team,slot)=>{const label=document.createElement('label'),select=document.createElement('select');select.setAttribute('aria-label',summary.textContent+' · equipe '+(slot+1));teamNames().forEach((name,id)=>option(select,id,name));select.value=team;select.onchange=()=>{const wanted=Number(select.value);let fromGroup=-1,fromSlot=-1;groups.forEach((row,i)=>{const at=row.indexOf(wanted);if(at>=0){fromGroup=i;fromSlot=at;}});try{if(project.changes.structure){const next=structuredClone(project.changes.structure);const rows=structureGroupRows(next);[rows[fromGroup][fromSlot],rows[g][slot]]=[rows[g][slot],rows[fromGroup][fromSlot]];setStructureGroupRows(next,rows);validateDeluxeStructure(next);project.changes.structure=next;}else project.changes.groups=moveDeluxeGroupTeam(groups,fromGroup,fromSlot,g,slot);renderGroups();$('groupStatus').textContent='Organização aplicada ao projeto. Salve ou gere a ROM.';}catch(e){select.value=team;$('groupStatus').textContent=e.message;}};label.append(select);body.append(label);});$('groupCards').append(card);});
}
$('resetGroups').onclick=()=>{delete project.changes.hiddenGroups;if(project.changes.structure){const n=project.changes.structure.teams.length;if(project.changes.structure.secret)project.changes.structure.secret=[54,55,56,57,58,59];project.changes.structure.groups=[...readDeluxeGroups(splitRom(file).rom),...Array.from({length:project.changes.structure.groups.length-6},(_,g)=>Array.from({length:6},(_,i)=>36+g*6+i))];}else {delete project.changes.groups;delete project.changes.groupLabels;}renderGroups();$('groupStatus').textContent='Grupos originais restaurados.';};

var structureCache;
function teamNames(){return project?.changes.structure?.teams.map(t=>t.name)??DELUXE_TEAMS;}
function playerBase(){const key=JSON.stringify(project.changes.structure);if(structureCache?.file!==file||structureCache?.key!==key)structureCache={file,key,base:prepareDeluxeStructure(splitRom(file).rom,project.changes.structure)};return structureCache.base;}
function renderTeams(){
 if(!project)return;const names=teamNames(),i=Math.min(Number($('teamSelection').value)||0,names.length-1);$('teamSelection').replaceChildren();names.forEach((name,id)=>option($('teamSelection'),id,name));$('teamSelection').value=i;$('teamCards').replaceChildren();
 const header=document.createElement('div'),heading=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small');header.className='team-navigation';heading.className='team-navigation-title';heading.setAttribute('aria-live','polite');name.textContent=names[i];const group=deluxeGroupView(splitRom(file).rom,project).find(row=>row.teams.some(team=>team.projectSlot===i));meta.textContent=`${i+1} / ${names.length} · 20 jogadores${group?' · '+group.name:''}`;heading.append(name,meta);
 for(const [step,label,symbol] of [[-1,'Equipe anterior','←'],[1,'Próxima equipe','→']]){const button=document.createElement('button');button.type='button';button.textContent=symbol;button.title=label;button.setAttribute('aria-label',label);button.disabled=names.length<2;button.onclick=()=>{$('teamSelection').value=String(adjacentTeam(i,names.length,step));renderTeams();};if(step===-1)header.append(button,heading);else header.append(button);}
 const t=project.changes.structure?.teams[i],body=document.createElement('div');body.className='card-body compact-grid';body.append(header);
 const label=document.createElement('label'),input=document.createElement('input');label.textContent='Nome no projeto e no Editor';input.value=t?.name??names[i];input.maxLength=32;input.disabled=!t;input.onchange=()=>{if(!input.value.trim()){input.value=t.name;return;}t.name=input.value.trim();renderTeams();renderGroups();renderPlayers();};label.append(input);body.append(label);
 {
  const tagLabel=document.createElement('label'),tag=document.createElement('input'),hint=document.createElement('small');
  tagLabel.textContent='Sigla da equipe (opcional)';tag.value=explicitTeamAbbreviation(project.changes,i);tag.placeholder=automaticTeamAbbreviation(names[i]);tag.maxLength=3;tag.pattern='[A-Z]{3}';
  hint.textContent='Vazio: usa automaticamente '+tag.placeholder+'.';
  tag.oninput=()=>{tag.value=tag.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);};
  tag.onchange=()=>{try{setTeamAbbreviation(project.changes,i,tag.value);status(tag.value?'Sigla '+tag.value+' salva no projeto.':'Sigla automática: '+tag.placeholder+'.');}catch(e){tag.value=explicitTeamAbbreviation(project.changes,i);status(e.message);}};
  tagLabel.append(tag,hint);body.append(tagLabel);
 }
 const l=document.createElement('label'),sel=document.createElement('select');l.textContent='Equipe-base dos recursos visuais';DELUXE_TEAMS.forEach((name,id)=>option(sel,id,name));sel.value=t?.sourceTeam??i;sel.disabled=i<36||!t;if((project.changes.teamVisuals||project.changes.teamPhotos)&&t){l.textContent='Recursos visuais da equipe';sel.textContent='';option(sel,'own','Próprios · '+t.name);sel.value='own';sel.disabled=true;sel.title=project.changes.teamPhotos?'Foto de seleção e recursos visuais próprios da referência.':'Bandeiras e uniformes próprios da referência.';}sel.onchange=()=>{t.sourceTeam=Number(sel.value);renderPlayers();};l.append(sel);body.append(l);$('teamCards').append(body);renderTeamVisualEditors(i);
}
function renderTeamVisualEditors(team){
 const base=splitRom(file).rom,previews=document.createElement('div');previews.className='team-image-previews';
 const panels=[],canvases=[];
 for(const [label,kind] of [['Bandeira / símbolo','flag'],['Equipe em formação','photo'],['Jogador com uniforme','uniform']]){
  const panel=document.createElement('div'),figure=document.createElement('figure'),caption=document.createElement('figcaption'),canvas=document.createElement('canvas');panel.className='team-visual-column '+kind;caption.textContent=label;canvas.setAttribute('aria-label',label+' · '+teamNames()[team]);figure.append(caption,canvas);panel.append(figure);previews.append(panel);panels.push(panel);canvases.push(canvas);
 }
 let uniformSelection={kit:0,frame:0};
 function redraw(onlyUniform=false){for(let j=onlyUniform?2:0;j<3;j++){const canvas=canvases[j];try{let view;if(j===0)view=deluxeTeamFlag(base,project,team);else if(j===1){const draft=project.changes.teamPhotoDrafts?.[visualTeamId(project,team)];panels[j].children[0].children[0].textContent=draft?'Equipe em formação · personalizada':'Equipe em formação';view=draft??deluxeTeamPicture(base,project,team);}else{const row=deluxeVisualRow(base,project,team),a=deluxeAppearance(base,project,team,1),{kit,frame,pattern}=uniformSelection;view={...deluxeUniformFramePicture(base,{frame,hair:a.hair,pattern:pattern??row.pattern}),colors:deluxePlayerPalette(row,a.palette,false,kit)};panels[j].children[0].children[0].textContent='Jogador com uniforme · '+(kit?'Reserva':'Titular')+' · Quadro '+(frame+1);}if(!view)throw Error('Prévia indisponível para esta composição.');drawIndexedPreview(canvas,view,view.colors);canvas.title='';}catch(e){canvas.title=e.message;canvas.width=1;canvas.height=1;}}}
 function update(next){if(next.changes.identityAssets)project.changes.identityAssets=next.changes.identityAssets;if(next.changes.teamVisuals)project.changes.teamVisuals=next.changes.teamVisuals;if(next.changes.teamPhotos)project.changes.teamPhotos=next.changes.teamPhotos;if(next.changes.teamPhotoDrafts)project.changes.teamPhotoDrafts=next.changes.teamPhotoDrafts;else delete project.changes.teamPhotoDrafts;redraw();renderPlayers();status(project.changes.teamPhotoDrafts?'Foto personalizada salva no projeto e pronta para gerar a ROM.':'Pixels e cores atualizados no projeto. Salve o projeto ou gere a ROM.');}
 const options={base,getProject:()=>project,getSelection:()=>Number($('teamSelection').value),team,onChange:update,onStatus:status};appendTeamPixelEditors(panels[0],{...options,uniformRoot:panels[2],onUniformPreview:selection=>{uniformSelection=selection;redraw(true);}});appendTeamPhotoEditor(panels[1],options);
 const numbers=document.createElement('fieldset'),legend=document.createElement('legend'),hint=document.createElement('small');legend.textContent='Cor do número da camisa (experimental)';numbers.append(legend);
 const active=project.changes.improvements.includes(SHIRT_NUMBER_COLOR_ID);
 hint.textContent=active?'Cores independentes por uniforme. Requer teste em partida.':'Ative o patch em Correções e melhorias → Patches visuais adicionais.';numbers.append(hint);
 const native=()=>{const p=deluxeVisualRow(base,project,team).flag;return (p[2]|p[3]<<8)&0x7fff;};
 for(const [kit,label] of [['home','Titular'],['away','Reserva']]){
  const row=document.createElement('div'),l=document.createElement('label'),input=document.createElement('input'),sample=document.createElement('strong'),reset=document.createElement('button');
  l.textContent=label+' ';input.type='color';input.disabled=!active;input.setAttribute('aria-label','Cor do número · '+label);sample.textContent='10';sample.style.background='#555';sample.style.padding='2px 8px';reset.type='button';reset.textContent='Original';reset.disabled=!active;
  const refresh=()=>{input.value=bgrToHex(project.changes.shirtNumberColors?.[team]?.[kit]??native());sample.style.color=input.value;};refresh();
  input.oninput=()=>{const colors=project.changes.shirtNumberColors??={};(colors[team]??={})[kit]=hexToBgr(input.value);refresh();status('Cor do número salva no projeto. Gere a ROM para aplicar.');};
  reset.onclick=()=>{const colors=project.changes.shirtNumberColors;if(colors?.[team]){delete colors[team][kit];if(!Object.keys(colors[team]).length)delete colors[team];if(!Object.keys(colors).length)delete project.changes.shirtNumberColors;}refresh();status('Cor original do número restaurada.');};
  l.append(input);row.append(l,sample,reset);numbers.append(row);
 }
 panels[2].append(numbers);redraw();$('teamCards').append(previews);
}
// Independent screen workspace: selecting a team here changes only the preview,
// never the selected record in the Equipes editor.
function renderSelectionScreen(){
 const picker=$('screenSelectionTeam'),previewHost=$('screenSelectionLayouts');
 const previous=Number(picker.value)||0;
 picker.replaceChildren();previewHost.replaceChildren();picker.disabled=!project;
 if(!project||!file)return;
 const names=teamNames(),team=Math.min(previous,names.length-1);
 names.forEach((name,slot)=>option(picker,slot,name));picker.value=String(team);
 const base=splitRom(file).rom,groups=deluxeGroupView(base,project);
 const groupTeams=groups.find(group=>group.teams.some(row=>row.projectSlot===team))?.teams??[];
 const getArtwork=view=>{if(!view)return null;const canvas=document.createElement('canvas');drawIndexedPreview(canvas,view,view.colors);return canvas;};
 const getFlag=slot=>{try{return getArtwork(deluxeTeamFlag(base,project,slot));}catch{return null;}};
 let flagArtwork=null,photoCanvas=null;
 try{flagArtwork=deluxeTeamFlag(base,project,team);}catch{}
 try{photoCanvas=getArtwork(project.changes.teamPhotoDrafts?.[visualTeamId(project,team)]??deluxeTeamPicture(base,project,team));}catch{}
 const onSelectTeam=slot=>{picker.value=String(slot);renderSelectionScreen();};
 let classicReference=null;
 if(team<DELUXE_TEAMS.length){
  const originalProject={changes:{}},originalGroup=deluxeGroupView(base,originalProject).find(group=>group.teams.some(row=>row.projectSlot===team));let originalPhoto=null;
  try{originalPhoto=getArtwork(deluxeTeamPicture(base,originalProject,team));}catch{}
  classicReference={name:DELUXE_TEAMS[team],groupTeams:originalGroup?.teams??[],photoCanvas:originalPhoto,getFlag:slot=>{try{return getArtwork(deluxeTeamFlag(base,originalProject,slot));}catch{return null;}}};
 }
 async function applySelectionLayout(layout){
  const original=project,rom=file,signature=JSON.stringify(project.changes),next=structuredClone(project);
  migrateScreenAdjustments(next.changes,{strictLegacy:true});next.changes.selectionLayoutApplied=layout;
  await buildDeluxeProject(rom,next);
  if(project!==original||file!==rom||JSON.stringify(project.changes)!==signature)throw Error('O projeto mudou durante a verificação. Aplique novamente.');
  project.changes.screenAdjustments=next.changes.screenAdjustments;
  for(const key of ['screenOptions','screenOptionsApplied'])if(!Object.hasOwn(next.changes,key))delete project.changes[key];
  project.changes.selectionLayoutApplied=layout;
 }
 installSelectionDesignEditor(previewHost,{
     getProject:()=>project,getFile:()=>file,groups,teamSlot:team,getFlag,
     getGradeArtwork:(slot,d,area,selected)=>{const composition=d.gradeComposition??'crest-flag',kind=composition.split('-')[area==='grid'?1:0];return getArtwork(gradeDisplayArtwork(gradeAreaArtwork(base,project,slot,composition,area),kind,area,d.palette,selected));},
     getPlayers:slot=>Array.from({length:20},(_,i)=>readDeluxePlayer(playerBase(),slot,i,project.changes.players)),
     onSelectTeam,onStatus:status,onApplyGrade:applySelectionLayout,
     mountNative:nativeHost=>renderSelectionLayoutEditor(nativeHost,{
       embedded:true,classicReference,project,teamName:teamNames()[team],teamId:visualTeamId(project,team),teamSlot:team,groupTeams,getFlag,
       flagCanvas:getFlag(team),flagArtwork,photoCanvas,onSelectTeam,
       onChange:next=>{project.changes.selectionLayout=next.changes.selectionLayout;},
       onApply:applySelectionLayout
     })
   });
}
$('screenSelectionTeam').onchange=renderSelectionScreen;
$('teamSelection').onchange=renderTeams;

let newGroupChoices=[];
function renderNewGroupChoices(){
 const choices=availablePlusTeams(project),used=new Set(newGroupChoices.filter(v=>v!==null));$('newGroupTeams').replaceChildren();
 for(let i=0;i<6;i++){const label=document.createElement('label'),select=document.createElement('select');label.textContent='Equipe '+(i+1);select.setAttribute('aria-label','Nova equipe '+(i+1));option(select,'','Selecione uma equipe…');for(const t of choices)if(!used.has(t.plusId)||t.plusId===newGroupChoices[i])option(select,t.plusId,t.name);select.value=newGroupChoices[i]??'';select.onchange=()=>{newGroupChoices[i]=select.value===''?null:Number(select.value);renderNewGroupChoices();};label.append(select);$('newGroupTeams').append(label);}
 $('confirmNewGroup').disabled=newGroupChoices.some(v=>v===null)||new Set(newGroupChoices).size!==6;
}
$('addStructureGroup').onclick=()=>{if(!project)return;newGroupChoices=Array(6).fill(null);$('newGroupPanel').hidden=false;$('newGroupStatus').textContent='';renderNewGroupChoices();};
$('cancelNewGroup').onclick=()=>{$('newGroupPanel').hidden=true;newGroupChoices=[];};
$('confirmNewGroup').onclick=async()=>{const p=project,current=file,signature=JSON.stringify(p.changes);try{const next=addPlusCatalogGroup(splitRom(current).rom,p,newGroupChoices);await buildDeluxeProject(current,next);if(project!==p||file!==current||JSON.stringify(p.changes)!==signature)throw Error('O projeto mudou. Selecione o grupo novamente.');project=next;$('newGroupPanel').hidden=true;render();$('groupStatus').textContent='Grupo criado com seis equipes e seus elencos Plus. Salve o projeto ou gere a ROM.';}catch(e){$('newGroupStatus').textContent=e.message;}};
$('applyPlusGroups').onclick=async()=>{const p=project,current=file,signature=JSON.stringify(p.changes);try{const next=applyPlusGroupOrganization(splitRom(current).rom,p);await buildDeluxeProject(current,next);if(project!==p||file!==current||JSON.stringify(p.changes)!==signature)throw Error('O projeto mudou. Repita a aplicação.');project=next;$('newGroupPanel').hidden=true;render();$('groupStatus').textContent='Nove grupos Plus aplicados. As edições existentes das equipes e jogadores foram preservadas.';}catch(e){$('groupStatus').textContent=e.message;}};
$('resetStructure').onclick=()=>{preserveNativeTeamAbbreviations(project.changes);delete project.changes.hiddenGroups;delete project.changes.structure;delete project.changes.teamPhotos;delete project.changes.teamVisuals;delete project.changes.groups;delete project.changes.groupLabels;for(const key of Object.keys(project.changes.players??{}))if(Number(key.split(':')[0])>=36)delete project.changes.players[key];for(const key of Object.keys(project.changes.shirtNumberColors??{}))if(Number(key)>=36)delete project.changes.shirtNumberColors[key];$('playerTeam').value=0;render();$('groupStatus').textContent='Estrutura original restaurada. As edições dos 36 elencos nativos foram preservadas.';};

var presetFile,presetCatalog;
function textPt(scope,key){if(!scope)return undefined;if(scope==='menuTexts'&&key.startsWith('rules-native/')&&rulesUseGraphicText(project?.changes))return RULES_GRAPHIC_PORTUGUESE[key.split('/')[1]];if(presetFile!==file){presetFile=file;presetCatalog=textPresetFields(splitRom(file).rom);}return presetCatalog.find(f=>f.scope===scope&&f.key===key)?.portuguese;}
async function runTextPreset(scope,mode){const p=project,current=file,signature=JSON.stringify(p.changes);try{const next=applyTextPreset(p,splitRom(current).rom,scope,mode);await buildDeluxeProject(current,next);if(project!==p||file!==current||JSON.stringify(p.changes)!==signature){status('O projeto mudou durante a aplicação. Repita a ação.');return;}project=next;render();status(mode==='original'?'Textos originais restaurados na seção inteira.':mode==='portuguese-originals'?'Textos originais traduzidos; personalizações preservadas.':'Português aplicado à seção inteira. Você pode editar cada texto livremente.');}catch(e){status('Nenhum texto foi aplicado: '+e.message);}}
function addPresetButtons(host,scope){for(const [mode,label]of [['original','Restaurar todos os textos'],['portuguese','Português em todos os textos'],['portuguese-originals','Traduzir apenas originais']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=!project;b.onclick=()=>runTextPreset(scope,mode);host.append(b);}if(host.id==='allTextsActions'||!host.closest?.('[data-panel="texts"]'))installTextFilters(host);}
function renderTextActions(){for(const scope of ['allTexts','texts','nativeTexts','menuTexts','trainingHud','matchAnnouncements','matchStatistics','cursorHelp','mainMenu','titleTexts']){const host=$(scope+'Actions');host.replaceChildren();addPresetButtons(host,scope);}}

const tacticsEditor=installTacticsEditor({getProject:()=>project,setProject:next=>project=next,getFile:()=>file,onStatus:status});
const openingEditors=installOpeningEditors({getProject:()=>project,getFile:()=>file,onStatus:status});
const scenarioEditor=installScenarioEditor({getProject:()=>project,getFile:()=>file,onStatus:status});
const screenAdjustments=installScreenAdjustments({getProject:()=>project,getFile:()=>file,onCommit:()=>fileActions.clearDownload(),onStatus:status,onPreviewChange:id=>screenDesigns.draw(Object.keys(MATCH_DESIGN_SCREENS).find(k=>MATCH_DESIGN_SCREENS[k]===id)??id)});
document.addEventListener('deluxe:rules-layout-change',()=>{for(const row of $('rulesTextFields').querySelectorAll('.text-workspace-row'))row.revalidateText?.();});
const screenDesigns=installScreenDesigns({getProject:()=>project,getFile:()=>file,onStatus:status,drawNative:(id,mode)=>id==='01'?drawNativeMenu(mode):screenEditors.drawNative(MATCH_DESIGN_SCREENS[id]??'open-game',mode)});
const refreshMatchHuds=installMatchHuds(()=>project,()=>screenDesigns.draw('scoreboard'),status,()=>requestPanel('players',renderPlayers));
const screenEditors=installScreenEditors({getProject:()=>project,getFile:()=>file,textControl,addPresetButtons,onStatus:status,updateImprovements,onDesignChange:id=>id?screenDesigns.draw(Object.keys(MATCH_DESIGN_SCREENS).find(k=>MATCH_DESIGN_SCREENS[k]===id)??'02'):(screenDesigns.render(),true)});
const titleComposer=installTitleComposer({getProject:()=>project,getFile:()=>file,onStatus:status});

document.addEventListener?.('deluxe:title-screen-open',()=>{if(!project){titleComposer.render();return;}try{renderTitleScreen(splitRom(file).rom);renderTextActions();}catch(error){status('Falha ao atualizar Tela de título: '+error.message);}});
document.addEventListener?.('deluxe:overview-open',()=>renderOverview(document,project));
document.addEventListener?.('deluxe:team-selection-open',renderSelectionScreen);

function spaceReport(space){
 if(!space?.reclaimed)return '';
 const count=new Set(space.allocations.map(a=>a.owner)).size;
 const modules=count?' em '+count+(count===1?' módulo':' módulos'):'';
 const fmt=n=>n.toLocaleString('pt-BR');
 return 'Reserva comum da ROM · '+fmt(space.reclaimed)+' bytes liberados pela abertura, '+fmt(space.reclaimed-space.free)+' reutilizados'+modules+' e '+fmt(space.free)+' livres · ';
}
